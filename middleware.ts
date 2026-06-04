import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Create a new ratelimiter, that allows 10 requests per 10 seconds
const ratelimit = new Ratelimit({
  redis: new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL || '',
    token: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  }),
  limiter: Ratelimit.slidingWindow(10, "10 s"),
  analytics: true,
});

export async function middleware(request: NextRequest) {
    // Only apply rate limiting to sensitive endpoints
    const protectedRoutes = ['/api/ai/', '/api/evaluate', '/api/generate', '/api/resume'];
    const isProtected = protectedRoutes.some(route => request.nextUrl.pathname.startsWith(route));

    if (isProtected) {
        // Fallback for missing env vars
        if (!process.env.UPSTASH_REDIS_REST_URL) {
            console.warn("Missing UPSTASH_REDIS_REST_URL. Bypassing rate limit.");
            return NextResponse.next();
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
            // Fail open
            return NextResponse.next();
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/api/ai/:path*', '/api/evaluate', '/api/generate', '/api/resume/:path*'],
}
