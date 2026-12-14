// Pure helpers for network usernames. No database access here.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9_-]{1,22}[a-z0-9])?$/;

/** Whether `value` has the shape of a username (used to reject junk route params early). */
export function isValidUsername(value: string): boolean {
  return value.length >= USERNAME_MIN && value.length <= USERNAME_MAX && USERNAME_RE.test(value);
}

/**
 * Lowercase base username from a display name, falling back to the local part
 * of the email. Only [a-z0-9_-]; never empty.
 */
export function baseUsername(fullName: string | null | undefined, email: string | null | undefined): string {
  const fromName = slug(fullName ?? '');
  const fromEmail = slug((email ?? '').split('@')[0] ?? '');
  let base = fromName.length >= USERNAME_MIN ? fromName : fromEmail;
  if (base.length < USERNAME_MIN) base = base ? `${base}-member` : 'member';
  // Leave room for a numeric suffix.
  return base.slice(0, USERNAME_MAX - 5).replace(/[_-]+$/, '') || 'member';
}

function slug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/** Candidate usernames to try in order: base, base-2, base-3, …, then random suffixes. */
export function usernameCandidates(base: string, attempts = 6): string[] {
  const out = [base];
  for (let i = 2; i <= attempts; i++) out.push(`${base}-${i}`);
  return out;
}

export function randomUsername(base: string): string {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}
