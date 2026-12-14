import type { Metadata } from 'next'
import { createClient } from '@/utils/supabase/server'
import { getInvitePreview } from '@/lib/enterprise/team-invite-service'
import { isWellFormedInviteToken } from '@/lib/enterprise/invite-token'
import AcceptInviteClient from './AcceptInviteClient'

export const metadata: Metadata = {
  title: 'Accept team invitation',
  // The token is in the URL; never leak it to third parties via Referer.
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

/**
 * Public accept page for team invitations: /signup/invite?token=...
 *
 * Shows organization, role and inviter before sign-in. Sign-in / sign-up
 * links carry this page as a safe `next`, so the invite survives the password,
 * email-confirmation and Google OAuth round trips; on return the user clicks
 * Accept, and the server re-validates everything (token, status, expiry,
 * email match) before granting membership.
 */
export default async function AcceptTeamInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const raw = (await searchParams).token
  const token = typeof raw === 'string' ? raw : ''

  const preview = isWellFormedInviteToken(token)
    ? await getInvitePreview(token).catch(() => ({ ok: false as const, reason: 'invalid' as const }))
    : ({ ok: false as const, reason: 'invalid' as const })

  let signedInEmail: string | null = null
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    signedInEmail = user?.email ?? null
  } catch {
    signedInEmail = null
  }

  return (
    <AcceptInviteClient
      token={token}
      preview={preview}
      signedInEmail={signedInEmail}
    />
  )
}
