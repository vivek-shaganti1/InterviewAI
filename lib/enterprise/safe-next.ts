/**
 * Post-authentication redirect helpers.
 *
 * Pure functions with no imports, so they can run in client components, server
 * actions, route handlers and the plain-node test script alike.
 *
 * Only same-origin *paths* are acceptable redirect targets. A crafted
 * `?next=https://evil.com`, `//evil.com` or `/\evil.com` would otherwise turn
 * the post-login redirect into an open redirect, which is a convincing phishing
 * pivot because the user has just authenticated.
 */

/** Path of the public team-invitation accept page. */
export const TEAM_INVITE_PATH = "/signup/invite";

const PARSE_BASE = "http://safe-next.invalid";
const MAX_NEXT_LENGTH = 2048;

/**
 * Return `raw` if it is a safe same-origin relative path, else `fallback`.
 * The returned value is re-serialised from the parsed URL (path + query +
 * hash), so what is returned is exactly what the browser will navigate to.
 */
export function safeNextPath(raw: unknown, fallback: string): string;
export function safeNextPath(raw: unknown, fallback: null): string | null;
export function safeNextPath(raw: unknown, fallback: string | null): string | null {
  if (typeof raw !== "string") return fallback;
  if (raw.length === 0 || raw.length > MAX_NEXT_LENGTH) return fallback;
  // Must be a rooted path. Protocol-relative ("//host") and the backslash
  // variants browsers normalise to "//host" are rejected outright.
  if (raw[0] !== "/") return fallback;
  if (raw[1] === "/" || raw[1] === "\\") return fallback;
  // Backslashes and control characters (tab, CR, LF are stripped by URL
  // parsers, which can turn "/\t/evil.com" into "//evil.com").
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(raw, PARSE_BASE);
  } catch {
    return fallback;
  }
  if (parsed.origin !== PARSE_BASE) return fallback;
  // Never bounce back into the auth plumbing itself (redirect loops).
  if (parsed.pathname === "/auth/callback" || parsed.pathname.startsWith("/api/")) return fallback;

  const out = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  // Belt and braces: the normalised form must still be a single-slash path.
  if (!out.startsWith("/") || out.startsWith("//")) return fallback;
  return out;
}

function pathnameOf(path: string): string {
  const q = path.search(/[?#]/);
  return q === -1 ? path : path.slice(0, q);
}

/** Landing pages that the auth flows may replace with a role-specific one. */
export function isDefaultLanding(path: string | null | undefined): boolean {
  if (!path) return true;
  const p = pathnameOf(path);
  return p === "/" || p === "/login" || p === "/signup" || p === "/dashboard" || p === "/enterprise/dashboard";
}

/** A candidate following a room invite (`/join/<code>?token=...`). */
export function isCandidateJoinPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return /^\/join\/[^/?#]+/.test(path);
}

/** The team-invitation accept page. */
export function isTeamInvitePath(path: string | null | undefined): boolean {
  if (!path) return false;
  return pathnameOf(path) === TEAM_INVITE_PATH;
}

/**
 * Whether the OAuth flow may hand the callback a "this is a recruiter" role
 * hint. Never for candidates joining a room (that hint used to turn them into
 * managers and send them to /onboarding) nor for team invites (acceptance
 * assigns the role).
 */
export function shouldSetManagerRoleHint(next: string | null | undefined): boolean {
  return !isCandidateJoinPath(next) && !isTeamInvitePath(next);
}

/** Paths a candidate-role account may be sent to after signing in. */
export function isCandidateAllowedTarget(path: string | null | undefined): boolean {
  return isCandidateJoinPath(path) || isTeamInvitePath(path);
}

/** Build `/login?next=...` (or `/signup?next=...`) for a safe target. */
export function withNext(base: "/login" | "/signup", next: string | null | undefined): string {
  const safe = safeNextPath(next, null);
  return safe ? `${base}?next=${encodeURIComponent(safe)}` : base;
}
