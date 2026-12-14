// Pure-function tests for team invitations and post-login redirects.
// Run: node --test lib/enterprise/__tests__/team-auth.test.mjs
// (Node >= 22.18 / 23.6 strips TypeScript types natively.) No DB, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  safeNextPath,
  isDefaultLanding,
  isCandidateJoinPath,
  isTeamInvitePath,
  shouldSetManagerRoleHint,
  isCandidateAllowedTarget,
  withNext,
} from "../safe-next.ts";
import {
  generateInviteToken,
  hashInviteToken,
  tokenMatchesHash,
  isWellFormedInviteToken,
  evaluateInvite,
  buildInviteMetadata,
  inviteExpiresAt,
  buildInviteLink,
  isInvitableRole,
  normalizeEmail,
  INVITE_TTL_MS,
} from "../invite-token.ts";
import { pickActiveMembership } from "../active-org.ts";

test("safeNextPath accepts same-origin paths", () => {
  assert.equal(safeNextPath("/enterprise/rooms", "/x"), "/enterprise/rooms");
  assert.equal(safeNextPath("/join/ABC123?token=t0k", "/x"), "/join/ABC123?token=t0k");
  assert.equal(safeNextPath("/signup/invite?token=a-b_c", null), "/signup/invite?token=a-b_c");
  assert.equal(safeNextPath("/update-password", "/x"), "/update-password");
  assert.equal(safeNextPath("/a/../b", "/x"), "/b");
});

test("safeNextPath blocks open redirects", () => {
  const bad = [
    "https://evil.com",
    "http://evil.com/path",
    "//evil.com",
    "//evil.com/%2F..",
    "/\\evil.com",
    "\\\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/%0a/evil.com".replace("%0a", "\n"),
    "javascript:alert(1)",
    "evil.com",
    "",
    "/auth/callback?next=//evil.com",
    "/api/whatever",
    "/" + "a".repeat(5000),
    null,
    undefined,
    42,
    ["/ok"],
  ];
  for (const b of bad) {
    assert.equal(safeNextPath(b, "/fallback"), "/fallback", `should reject ${JSON.stringify(b)}`);
    assert.equal(safeNextPath(b, null), null);
  }
  // Encoded slashes stay inside the path; the result is still same-origin.
  const enc = safeNextPath("/%2F%2Fevil.com", "/f");
  assert.ok(enc.startsWith("/") && !enc.startsWith("//"));
});

test("flow classification", () => {
  assert.ok(isCandidateJoinPath("/join/ABC?token=1"));
  assert.ok(!isCandidateJoinPath("/join"));
  assert.ok(!isCandidateJoinPath("/joined/x"));
  assert.ok(isTeamInvitePath("/signup/invite?token=x"));
  assert.ok(!isTeamInvitePath("/signup"));
  assert.ok(isDefaultLanding(null));
  assert.ok(isDefaultLanding("/dashboard"));
  assert.ok(isDefaultLanding("/enterprise/dashboard"));
  assert.ok(!isDefaultLanding("/update-password"));
  assert.ok(!isDefaultLanding("/join/X?token=1"));
  assert.ok(!isDefaultLanding("/signup/invite?token=1"));
});

test("manager role hint is never set for candidate room links or invites", () => {
  assert.equal(shouldSetManagerRoleHint("/join/ABC?token=t"), false);
  assert.equal(shouldSetManagerRoleHint("/signup/invite?token=t"), false);
  assert.equal(shouldSetManagerRoleHint("/enterprise/dashboard"), true);
  assert.equal(shouldSetManagerRoleHint(null), true);
  assert.ok(isCandidateAllowedTarget("/join/ABC?token=t"));
  assert.ok(!isCandidateAllowedTarget("/enterprise/dashboard"));
});

test("withNext only carries safe targets", () => {
  assert.equal(withNext("/login", "/join/A?token=1"), "/login?next=%2Fjoin%2FA%3Ftoken%3D1");
  assert.equal(withNext("/signup", "//evil.com"), "/signup");
  assert.equal(withNext("/login", null), "/login");
});

test("invite tokens are random, 32 bytes, URL-safe", () => {
  const a = generateInviteToken();
  const b = generateInviteToken();
  assert.notEqual(a, b);
  assert.equal(Buffer.from(a, "base64url").length, 32);
  assert.ok(isWellFormedInviteToken(a));
  assert.ok(!isWellFormedInviteToken(a + "x"));
  assert.ok(!isWellFormedInviteToken("short"));
  assert.ok(!isWellFormedInviteToken(undefined));
  const h = hashInviteToken(a);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.ok(tokenMatchesHash(a, h));
  assert.ok(!tokenMatchesHash(b, h));
  assert.ok(!tokenMatchesHash(a, "zz"));
  assert.ok(!tokenMatchesHash(a, undefined));
  assert.equal(buildInviteLink("https://app.example/", a), `https://app.example/signup/invite?token=${a}`);
});

function makeInvite(token, overrides = {}) {
  const now = new Date("2026-01-01T00:00:00Z");
  return {
    status: "pending",
    email: "Invitee@Example.com",
    createdAt: now,
    metadata: buildInviteMetadata({}, hashInviteToken(token), now),
    ...overrides,
  };
}

test("evaluateInvite enforces token, status, expiry and email", () => {
  const token = generateInviteToken();
  const inv = makeInvite(token);
  const t0 = new Date("2026-01-02T00:00:00Z");
  assert.deepEqual(evaluateInvite(inv, token, "invitee@example.com", t0), { ok: true });
  assert.deepEqual(evaluateInvite(inv, token, "  INVITEE@example.COM ", t0), { ok: true });
  assert.deepEqual(evaluateInvite(inv, token, null, t0), { ok: true });
  assert.equal(evaluateInvite(inv, token, "other@example.com", t0).reason, "email-mismatch");
  assert.equal(evaluateInvite(inv, generateInviteToken(), "invitee@example.com", t0).reason, "invalid");
  assert.equal(evaluateInvite(null, token, null, t0).reason, "invalid");
  assert.equal(evaluateInvite({ ...inv, status: "revoked" }, token, null, t0).reason, "revoked");
  assert.equal(evaluateInvite({ ...inv, status: "accepted" }, token, null, t0).reason, "already-accepted");
  const late = new Date(new Date("2026-01-01T00:00:00Z").getTime() + INVITE_TTL_MS + 1);
  assert.equal(evaluateInvite(inv, token, "invitee@example.com", late).reason, "expired");
  // Legacy invite with no token hash can never be accepted by link.
  assert.equal(evaluateInvite({ ...inv, metadata: {} }, token, null, t0).reason, "invalid");
});

test("resend rotates the token and invalidates the old link", () => {
  const oldToken = generateInviteToken();
  const inv = makeInvite(oldToken);
  const newToken = generateInviteToken();
  const later = new Date("2026-01-03T00:00:00Z");
  const meta = buildInviteMetadata(inv.metadata, hashInviteToken(newToken), later);
  const rotated = { ...inv, metadata: meta, createdAt: later };
  assert.equal(meta.resendCount, 1);
  assert.equal(evaluateInvite(rotated, oldToken, null, later).reason, "invalid");
  assert.deepEqual(evaluateInvite(rotated, newToken, null, later), { ok: true });
  assert.equal(inviteExpiresAt(rotated).getTime(), later.getTime() + INVITE_TTL_MS);
});

test("legacy invites expire from created_at", () => {
  const created = new Date("2026-01-01T00:00:00Z");
  assert.equal(inviteExpiresAt({ metadata: {}, createdAt: created }).getTime(), created.getTime() + INVITE_TTL_MS);
});

test("roles and emails", () => {
  for (const r of ["admin", "manager", "recruiter", "hiring_manager", "observer"]) assert.ok(isInvitableRole(r));
  for (const r of ["owner", "candidate", "", null, "ADMIN"]) assert.ok(!isInvitableRole(r));
  assert.equal(normalizeEmail("  A@B.Co "), "a@b.co");
});

test("active org resolution is deterministic", () => {
  const m = [
    { organizationId: "org-b", createdAt: new Date("2026-02-01") },
    { organizationId: "org-a", createdAt: new Date("2026-03-01") },
    { organizationId: "org-c", createdAt: new Date("2026-02-01") },
  ];
  assert.equal(pickActiveMembership(m, "org-a").organizationId, "org-a");
  assert.equal(pickActiveMembership(m, "org-gone").organizationId, "org-b");
  assert.equal(pickActiveMembership(m, null).organizationId, "org-b");
  assert.equal(pickActiveMembership([...m].reverse(), null).organizationId, "org-b");
  assert.equal(pickActiveMembership([], "org-a"), null);
});
