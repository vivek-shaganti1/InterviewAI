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

  if (code) {
    console.log("[Auth Callback] Received code:", code ? "YES" : "NO");
    const supabase = await createClient()
    const { error, data: sessionData } = await supabase.auth.exchangeCodeForSession(code)
    
    console.log("[Auth Callback] exchangeCodeForSession error:", error?.message || "None");
    console.log("[Auth Callback] session exists?:", !!sessionData?.session);
    
    if (sessionData?.session) {
      console.log("[Auth Callback] Session User ID:", sessionData.session.user.id);
      console.log("[Auth Callback] Session Email:", sessionData.session.user.email);
      console.log("[Auth Callback] Session User Metadata:", JSON.stringify(sessionData.session.user.user_metadata));
    }

    if (!error) {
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

  // return the user to an error page with instructions
  return NextResponse.redirect(`${origin}/login?error=auth-callback-failed`)
}
