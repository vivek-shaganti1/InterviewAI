import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder')) {
    // Graceful fallback for missing env vars in middleware - skip auth checks to prevent 500s, 
    // but the login page will show an error if they try to log in.
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname;

  // Protect enterprise, dashboard, and onboarding routes
  const isRecruiterRoute = pathname.startsWith('/enterprise') || pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding');
  if (isRecruiterRoute) {
    if (!user) {
      console.log(`[Middleware] Redirecting from ${pathname} - Reason: No user session`);
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'unauthorized')
      return NextResponse.redirect(url)
    }
    
    let role = user.user_metadata?.role || 'candidate';
    
    // Legacy role mapping
    if (role === "owner") role = "admin";
    if (role === "recruiter") role = "manager";
    if (role === "viewer") role = "candidate";

    console.log(`[Middleware] Path: ${pathname} | User Role: ${role} | Original Role: ${user.user_metadata?.role}`);

    const allowedRoles = ['admin', 'manager', 'recruiter', 'hiring_manager', 'observer'];
    if (!allowedRoles.includes(role)) {
      console.log(`[Middleware] Redirecting from ${pathname} - Reason: Role "${role}" is not in allowed list [${allowedRoles.join(', ')}]`);
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'unauthorized-role')
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
