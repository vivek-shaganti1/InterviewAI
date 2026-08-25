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

export async function middleware(request: NextRequest) {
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

    // 1. Refresh Supabase session & enforce role guards
    const authResponse = await updateSession(request);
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
