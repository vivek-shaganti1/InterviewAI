'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, users, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { createAuditLog } from "@/lib/auth/audit";
export async function login(formData: FormData) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || url.includes('placeholder')) {
    return { error: 'Supabase authentication is not configured. Please add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment.' };
  }

  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return { error: error.message }
  }

  // Check if user has an organization
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    // Upsert user to ensure they exist in our users table
    const userRole = user.user_metadata?.role || 'candidate';
    await db.insert(users).values({
      id: user.id,
      email: user.email!,
      fullName: user.user_metadata?.full_name || '',
      role: userRole,
    }).onConflictDoUpdate({
      target: users.id,
      set: { role: userRole }
    });

    if (userRole === 'candidate') {
      revalidatePath('/', 'layout')
      return { redirect: '/login?error=candidate-login-restricted' }
    }

    if (userRole === 'manager') {
      let memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
      if (memberships.length === 0) {
        // Auto-create default organization
        const orgName = `${user.user_metadata?.full_name || 'My'} Organization`;
        await db.transaction(async (tx) => {
          const [org] = await tx.insert(organizations).values({
            name: orgName,
            slug: orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.random().toString(36).substring(2, 6),
            ownerId: user.id,
          }).returning();

          await tx.update(users)
            .set({ organizationId: org.id })
            .where(eq(users.id, user.id));

          await tx.insert(organizationMembers).values({
            organizationId: org.id,
            userId: user.id,
            role: 'admin',
            permissions: ["manage_team", "view_reports", "create_rooms"],
          });
        });
        
        memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
      }

      // Log successful login
      const orgId = memberships.length > 0 ? memberships[0].organizationId : null;
      await createAuditLog({
        userId: user.id,
        userEmail: user.email,
        organizationId: orgId,
        action: "login",
        targetType: "user",
        targetId: user.id,
        severity: "info",
        metadata: { email: user.email }
      });
    }
  }

  revalidatePath('/', 'layout')
  return { redirect: '/enterprise/dashboard' }
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signUp(data)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  redirect('/enterprise/dashboard')
}

export async function signout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
