import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { updateSession } from '@/utils/supabase/middleware';

// Lazily initialize ratelimiter to prevent startup crashes when env credentials are missing
let ratelimit: Ratelimit | null = null;
if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  try {
    ratelimit = new Ratelimit({
      redis: new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      }),
      limiter: Ratelimit.slidingWindow(10, "10 s"),
      analytics: true,
    });
  } catch (e) {
    console.error("Failed to initialize Upstash Redis Ratelimit client:", e);
  }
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
        '/api/evaluate',           // covers /api/evaluate and /api/evaluation/*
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
        if (!ratelimit) {
            // Fail CLOSED in production: a deploy missing the Upstash env vars
            // previously had zero rate limiting on every LLM endpoint, silently.
            if (process.env.NODE_ENV === 'production') {
                return new NextResponse(
                    JSON.stringify({ error: "Rate limiting is unavailable. Please try again shortly." }),
                    { status: 503, headers: { "content-type": "application/json", "retry-after": "30" } }
                );
            }
            console.warn("Ratelimiter not active: missing UPSTASH_REDIS_REST_URL. Bypassing rate limit (non-production only).");
            return authResponse;
        }

        // Key on the authenticated user when we have one, so a single account
        // cannot bypass the limit by rotating IPs, and users behind a shared
        // corporate NAT do not starve each other.
        const ip = request.headers.get("x-forwarded-for") ?? "127.0.0.1";
        const userIdCookie = request.cookies.getAll().find(c => c.name.startsWith('sb-') && c.name.endsWith('-auth-token'));
        const identifier = userIdCookie ? `u:${userIdCookie.value.slice(0, 64)}` : `ip:${ip}`;

        try {
            const { success, limit, reset, remaining } = await ratelimit.limit(identifier);
            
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
            console.error("Rate limit error:", error);
            if (process.env.NODE_ENV === 'production') {
                return new NextResponse(
                    JSON.stringify({ error: "Rate limiting is unavailable. Please try again shortly." }),
                    { status: 503, headers: { "content-type": "application/json", "retry-after": "30" } }
                );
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
