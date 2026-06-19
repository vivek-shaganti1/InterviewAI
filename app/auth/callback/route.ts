import { NextResponse } from 'next/server'
// The client you created from the Server-Side Auth instructions
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, users, recruiters } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  // if "next" is in param, use it as the redirect URL
  const next = searchParams.get('next') ?? '/dashboard'

  let exchangeError: any = null;
  let sessionData: any = null;

  if (code) {
    console.log("[Auth Callback] Received code:", code ? "YES" : "NO");
    const supabase = await createClient()
    const res = await supabase.auth.exchangeCodeForSession(code)
    exchangeError = res.error;
    sessionData = res.data;
    
    console.log("[Auth Callback] exchangeCodeForSession error:", exchangeError?.message || "None");
    console.log("[Auth Callback] session exists?:", !!sessionData?.session);
    
    if (sessionData?.session) {
      console.log("[Auth Callback] Session User ID:", sessionData.session.user.id);
      console.log("[Auth Callback] Session Email:", sessionData.session.user.email);
      console.log("[Auth Callback] Session User Metadata:", JSON.stringify(sessionData.session.user.user_metadata));
    }

    if (!exchangeError) {
      // Check if user has an organization
      const { data: { user } } = await supabase.auth.getUser();
      let redirectUrl = next;
      if (user) {
        // Legacy role compatibility mapping
        let userRole = user.user_metadata?.role || 'candidate';
        if (userRole === "owner") userRole = "admin";
        if (userRole === "recruiter") userRole = "manager";
        if (userRole === "viewer") userRole = "candidate";
        
        console.log("[Auth Callback] Mapped userRole:", userRole);
        
        await db.transaction(async (tx) => {
          await tx.insert(users).values({
            id: user.id,
            email: user.email!,
            fullName: user.user_metadata?.full_name || '',
            role: userRole,
          }).onConflictDoUpdate({
            target: users.id,
            set: { role: userRole }
          });
          
          if (userRole === 'manager') {
            await tx.insert(recruiters).values({
              id: user.id
            }).onConflictDoNothing();
          }
        });

        if (userRole === 'manager' || userRole === 'admin') {
          const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
          if (memberships.length === 0) {
            redirectUrl = '/onboarding';
          }
        } else if (userRole === 'candidate' && (redirectUrl === '/dashboard' || redirectUrl === '/enterprise/dashboard')) {
          // Candidates should never be sent to recruiter dashboards
          redirectUrl = '/';
          console.log("[Auth Callback] Candidate role detected — redirecting to / instead of dashboard");
        }
      }

      const forwardedHost = request.headers.get('x-forwarded-host') // original origin before load balancer
      const isLocalEnv = process.env.NODE_ENV === 'development'
      
      let finalRedirect = "";
      if (isLocalEnv) {
        finalRedirect = `${origin}${redirectUrl}`;
      } else if (forwardedHost) {
        finalRedirect = `https://${forwardedHost}${redirectUrl}`;
      } else {
        finalRedirect = `${origin}${redirectUrl}`;
      }
      
      console.log("[Auth Callback] Final Redirect URL:", finalRedirect);
      return NextResponse.redirect(finalRedirect);
    }
  }

  // Detailed auth callback failure logging
  const cookiesPresent = request.headers.get('cookie') 
    ? request.headers.get('cookie')!.split(';').map(c => c.split('=')[0].trim())
    : [];
  
  console.error("[Auth Callback Failure Debug]", JSON.stringify({
    code: code || "MISSING",
    error: exchangeError?.message || null,
    error_description: exchangeError?.name || null,
    session_exists: !!sessionData?.session,
    user_exists: false, // will check if code worked
    redirect_url: next,
    current_host: request.headers.get('host'),
    current_origin: origin,
    cookies_present: cookiesPresent
  }, null, 2));

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=auth-callback-failed`)
}
