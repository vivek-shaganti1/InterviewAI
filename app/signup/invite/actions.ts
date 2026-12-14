'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { acceptTeamInvite } from '@/lib/enterprise/team-invite-service'

const MESSAGES: Record<string, string> = {
  invalid: 'This invitation link is not valid. It may have been replaced by a newer invite.',
  revoked: 'This invitation was revoked by an administrator.',
  'already-accepted': 'This invitation has already been used.',
  expired: 'This invitation has expired. Ask an administrator to resend it.',
  'email-mismatch': 'You are signed in with a different email address than the one invited.',
  'seat-limit': 'This organization has no free seats. Ask an administrator to free one, then try again.',
  unauthorized: 'Please sign in to accept this invitation.',
}

export async function acceptTeamInviteAction(token: string): Promise<{ error: string }> {
  let ok = false
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: MESSAGES.unauthorized }

    const result = await acceptTeamInvite(token, user)
    if (!result.ok) return { error: MESSAGES[result.reason] ?? MESSAGES.invalid }
    ok = true
  } catch (err: any) {
    console.error('[Team Invite] Accept failed:', err?.message || err)
    return { error: 'Could not accept the invitation. Please try again.' }
  }

  // redirect() throws, so it must run outside the try block.
  if (ok) {
    revalidatePath('/', 'layout')
    redirect('/enterprise/dashboard')
  }
  return { error: MESSAGES.invalid }
}
