// Run: node --import tsx --test lib/email/reportRecipient.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickReportRecipient, type RecipientCandidate } from "./reportRecipient";

const m = (userId: string, over: Partial<RecipientCandidate> = {}): RecipientCandidate => ({
  userId,
  email: `${userId}@acme.test`,
  memberRole: "manager",
  notificationPreferences: { email: true },
  ...over,
});

test("the room creator gets the report", () => {
  const r = pickReportRecipient({ roomCreator: m("creator"), orgOwner: m("owner", { memberRole: "admin" }), admins: [m("admin", { memberRole: "admin" })] });
  assert.deepEqual(r, { email: "creator@acme.test", userId: "creator", reason: "room_creator" });
});

test("a creator who left the organization is skipped for the owner", () => {
  const r = pickReportRecipient({ roomCreator: m("creator", { memberRole: null }), orgOwner: m("owner", { memberRole: "admin" }), admins: [] });
  assert.equal(r?.reason, "org_owner");
  assert.equal(r?.email, "owner@acme.test");
});

test("email notifications turned off are respected", () => {
  const r = pickReportRecipient({
    roomCreator: m("creator", { notificationPreferences: { email: false } }),
    orgOwner: m("owner", { memberRole: "admin", notificationPreferences: { email: false } }),
    admins: [m("owner", { memberRole: "admin", notificationPreferences: { email: false } }), m("admin2", { memberRole: "admin" })],
  });
  assert.equal(r?.userId, "admin2");
  assert.equal(r?.reason, "org_admin");
});

test("only admins are used as the last fallback", () => {
  const r = pickReportRecipient({ admins: [m("mgr", { memberRole: "manager" })] });
  assert.equal(r, null);
});

test("nobody suitable means no email, never a placeholder", () => {
  assert.equal(pickReportRecipient({ admins: [] }), null);
  assert.equal(pickReportRecipient({ roomCreator: m("c", { email: "" }), admins: [] }), null);
});

test("missing preferences count as email on", () => {
  const r = pickReportRecipient({ roomCreator: m("c", { notificationPreferences: null }), admins: [] });
  assert.equal(r?.reason, "room_creator");
});
