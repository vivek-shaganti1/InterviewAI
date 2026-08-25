import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseConfigured =
    !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder') &&
    !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseConfigured) {
    // Fail CLOSED in production. Previously a missing/typo'd env var silently
    // skipped every route guard, making /enterprise and /dashboard fully public
    // rather than producing a visible failure.
    if (process.env.NODE_ENV === 'production') {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'auth-unavailable');
      const isGuardedRoute =
        request.nextUrl.pathname.startsWith('/enterprise') ||
        request.nextUrl.pathname.startsWith('/dashboard') ||
        request.nextUrl.pathname.startsWith('/onboarding');
      if (isGuardedRoute) return NextResponse.redirect(url);
    }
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
        const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'unauthorized')
      return NextResponse.redirect(url)
    }
    
    // NOTE: this is a COARSE gate only. `user_metadata` is client-writable, so it
    // cannot be trusted for authorization — it just keeps obvious non-recruiters
    // off these routes cheaply at the edge. The authoritative check is
    // verifyUserPermission(), which resolves the role from organization_members
    // in the database, and every enterprise page/action must call it.
    let role = user.user_metadata?.role || 'candidate';
    
    // Legacy role mapping
    if (role === "owner") role = "admin";
    if (role === "recruiter") role = "manager";
    if (role === "viewer") role = "candidate";

    const allowedRoles = ['admin', 'manager', 'recruiter', 'hiring_manager', 'observer'];
    if (!allowedRoles.includes(role)) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('error', 'unauthorized-role')
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
