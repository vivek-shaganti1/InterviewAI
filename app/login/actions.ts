'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { db } from "@/lib/db/adapters/postgres";
import { organizationMembers, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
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

    if (userRole === 'recruiter') {
      const memberships = await db.select().from(organizationMembers).where(eq(organizationMembers.userId, user.id));
      if (memberships.length === 0) {
        revalidatePath('/', 'layout')
        return { redirect: '/onboarding' }
      }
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
