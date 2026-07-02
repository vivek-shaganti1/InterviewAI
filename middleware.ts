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

    // 2. Rate limiting for sensitive endpoints
    const protectedRoutes = ['/api/ai/', '/api/evaluate', '/api/generate', '/api/resume'];
    const isProtected = protectedRoutes.some(route => request.nextUrl.pathname.startsWith(route));

    if (isProtected) {
        if (!ratelimit) {
            console.warn("Ratelimiter not active: Missing UPSTASH_REDIS_REST_URL or initialization failed. Bypassing rate limit.");
            return authResponse;
        }

        const ip = request.headers.get("x-forwarded-for") ?? "127.0.0.1";
        
        try {
            const { success, limit, reset, remaining } = await ratelimit.limit(ip);
            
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
