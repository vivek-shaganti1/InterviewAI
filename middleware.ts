import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { updateSession } from '@/utils/supabase/middleware';

// Lazily initialize ratelimiter to prevent startup crashes when env credentials are missing
let ratelimit: Ratelimit | null = null;
// Proctoring traffic (webcam telemetry, tab-switch events) gets its own,
// larger budget. Sharing one 10-per-10s bucket with the LLM routes meant the
// webcam alone could exhaust it and the candidate's next answer got a 429.
let integrityRatelimit: Ratelimit | null = null;
const INTEGRITY_LIMIT = 40;
if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  try {
    ratelimit = new Ratelimit({
      redis: new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
        // The default (5 retries, exponential backoff) added ~4.3 s to every
        // protected request whenever Redis was unreachable.
        retry: { retries: 1, backoff: () => 100 },
      }),
      limiter: Ratelimit.slidingWindow(10, "10 s"),
      // On timeout the library allows the request; keep that wait short.
      timeout: 1000,
      analytics: false,
      prefix: "rl:ai",
    });
    integrityRatelimit = new Ratelimit({
      redis: new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
        retry: { retries: 1, backoff: () => 100 },
      }),
      limiter: Ratelimit.slidingWindow(INTEGRITY_LIMIT, "10 s"),
      timeout: 1000,
      analytics: false,
      prefix: "rl:integrity",
    });
  } catch (e) {
    console.error("Failed to initialize Upstash Redis Ratelimit client:", e);
  }
}

// After a Redis failure, skip Redis for a minute instead of paying the
// failed round trip on every request.
let redisDownUntil = 0;

// Fallback limiter used when Upstash is not configured. Per server instance
// only, so it is weaker than Redis (each instance counts on its own), but it
// still caps a single client hammering the LLM routes. Before this, a missing
// Upstash config made every interview API return 503 in production.
const LOCAL_LIMIT = 10;
const LOCAL_WINDOW_MS = 10_000;
const localHits = new Map<string, number[]>();
function localRateLimit(key: string, max = LOCAL_LIMIT): boolean {
  const now = Date.now();
  const hits = (localHits.get(key) ?? []).filter((t) => now - t < LOCAL_WINDOW_MS);
  if (hits.length >= max) {
    localHits.set(key, hits);
    return false;
  }
  hits.push(now);
  localHits.set(key, hits);
  if (localHits.size > 5000) {
    for (const [k, v] of localHits) {
      if (!v.length || now - v[v.length - 1] >= LOCAL_WINDOW_MS) localHits.delete(k);
    }
  }
  return true;
}

/**
 * Rate-limit key. Signed-in users are keyed on their user id (the JWT "sub"
 * claim, read without verification: this is a bucket name, not an auth check).
 * The previous key was the first 64 characters of the cookie, which are the
 * same base64 JSON/JWT header for nearly every user, so all signed-in users
 * shared one bucket.
 */
function rateLimitKey(request: NextRequest): string {
  const ip = (request.headers.get("x-forwarded-for") ?? "127.0.0.1").split(",")[0].trim();
  try {
    const parts = request.cookies.getAll()
      .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => c.value);
    if (parts.length) {
      let raw = parts.join("");
      if (raw.startsWith("base64-")) raw = atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
      const token = JSON.parse(raw)?.access_token as string | undefined;
      const payload = token?.split(".")[1];
      if (payload) {
        const sub = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")))?.sub;
        if (typeof sub === "string" && sub) return `u:${sub}`;
      }
    }
  } catch {
    // fall through to IP
  }
  return `ip:${ip}`;
}

/**
 * Auth cookies are scoped to one host, so a session started on the custom
 * domain does not exist on the *.vercel.app alias (and the reverse). Users who
 * bounced between the two had to sign in again on each. In production, send
 * page traffic on the Vercel alias to the canonical host from
 * NEXT_PUBLIC_APP_URL. Preview deployments and /api (webhooks) are left alone.
 */
function canonicalHostRedirect(request: NextRequest): NextResponse | null {
    if (process.env.VERCEL_ENV !== 'production') return null;
    let canonical: URL;
    try {
        canonical = new URL(process.env.NEXT_PUBLIC_APP_URL || '');
    } catch {
        return null;
    }
    if (canonical.hostname.endsWith('.vercel.app') || canonical.hostname === 'localhost') return null;

    const host = request.headers.get('host') || request.nextUrl.host;
    if (!host.endsWith('.vercel.app')) return null;
    if (request.nextUrl.pathname.startsWith('/api/')) return null;

    const url = request.nextUrl.clone();
    url.protocol = canonical.protocol;
    url.host = canonical.host;
    url.port = '';
    return NextResponse.redirect(url, 308);
}

export async function middleware(request: NextRequest) {
    const canonicalRedirect = canonicalHostRedirect(request);
    if (canonicalRedirect) return canonicalRedirect;

    const pathname = request.nextUrl.pathname;
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
        const url = request.nextUrl.clone();
        url.pathname = '/enterprise/dashboard';
        return NextResponse.redirect(url);
    }
    if (pathname === '/dashboard/candidates' || pathname === '/dashboard/candidates/') {
        const url = request.nextUrl.clone();
        url.pathname = '/enterprise/candidates';
        return NextResponse.redirect(url);
    }

    // 1. Refresh Supabase session & enforce role guards. API routes do their
    // own auth checks (and can refresh cookies themselves), so skip the extra
    // Supabase Auth round trip for them; they only need rate limiting below.
    const authResponse = pathname.startsWith('/api/')
        ? NextResponse.next({ request })
        : await updateSession(request);
    if (authResponse.status === 307 || authResponse.status === 302) {
        return authResponse;
    }

    // 2. Rate limiting for expensive endpoints.
    // Every route below either invokes an LLM (often several agents per call),
    // compiles a PDF, or proxies a code-execution sandbox — i.e. each request
    // costs real money. The previous list covered '/api/ai/', which does not
    // exist, and missed the entire /api/evaluation/* agent fan-out.
    const protectedRoutes = [
        '/api/evaluat',            // /api/evaluate and /api/evaluation/* ("/api/evaluate" did not match "/api/evaluation")
        '/api/generate',           // covers /api/generate and /api/generate/*
        '/api/resume',             // covers /api/resume and /api/resume-intelligence
        '/api/orchestration',
        '/api/execute-code',
        '/api/pdf',
        '/api/reports',
        '/api/reporting',
        '/api/memory',
        '/api/job-intelligence',
        '/api/integrity',
        '/api/auth/invite',
    ];
    const isProtected = protectedRoutes.some(route => request.nextUrl.pathname.startsWith(route));

    if (isProtected) {
        const isIntegrity = request.nextUrl.pathname.startsWith('/api/integrity');
        const limiter = isIntegrity ? integrityRatelimit : ratelimit;
        const localMax = isIntegrity ? INTEGRITY_LIMIT : LOCAL_LIMIT;
        const identifier = `${isIntegrity ? 'int' : 'ai'}:${rateLimitKey(request)}`;

        if (!limiter || Date.now() < redisDownUntil) {
            if (!limiter && process.env.NODE_ENV === 'production') {
                console.warn("Upstash rate limiter not configured; using per-instance fallback limiter.");
            }
            if (!localRateLimit(identifier, localMax)) {
                return new NextResponse("Too Many Requests. Rate limit exceeded.", { status: 429, headers: { "retry-after": "10" } });
            }
            return authResponse;
        }

        try {
            const { success, limit, reset, remaining, reason } = await limiter.limit(identifier);
            if (reason === "timeout") {
                redisDownUntil = Date.now() + 60_000;
                if (!localRateLimit(identifier, localMax)) {
                    return new NextResponse("Too Many Requests. Rate limit exceeded.", { status: 429, headers: { "retry-after": "10" } });
                }
                return authResponse;
            }
            
            if (!success) {
                return new NextResponse("Too Many Requests. Rate limit exceeded.", {
                    status: 429,
                    headers: {
                        "X-RateLimit-Limit": limit.toString(),
                        "X-RateLimit-Remaining": remaining.toString(),
                        "X-RateLimit-Reset": reset.toString(),
                    },
                });
            }
        } catch (error) {
            // Redis unreachable: degrade to the local limiter rather than
            // taking every interview offline.
            console.error("Rate limit error, using fallback limiter for 60s:", error);
            redisDownUntil = Date.now() + 60_000;
            if (!localRateLimit(identifier, localMax)) {
                return new NextResponse("Too Many Requests. Rate limit exceeded.", { status: 429, headers: { "retry-after": "10" } });
            }
            return authResponse;
        }
    }

    return authResponse;
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - images/assets with standard extensions
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
