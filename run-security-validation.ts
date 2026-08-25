import "./lib/db/env-setup";
process.env.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
import { db } from "./lib/db/adapters/postgres";
import { 
  users, 
  organizations, 
  organizationMembers, 
  interviewRooms, 
  securityAuditLogs,
  recruiters,
  candidateInvitations,
  emailLogs
} from "./lib/db/schema";
import { eq, and } from "drizzle-orm";
// `setMockUserOverride` was a module-global auth bypass exported from
// lib/auth/rbac.ts. It has been removed: in a long-lived server process it
// impersonated an identity for every concurrent request. These RBAC scenarios
// now need a real Supabase session; the local shim below only keeps this script
// compiling and makes the gap explicit rather than silently "passing".
function setMockUserOverride(_user: { id: string; email: string; user_metadata?: { role?: string } }) {
  throw new Error(
    "RBAC simulation unavailable: sign in as a real test user instead of overriding auth."
  );
}
import { inviteCandidateAction } from "./app/enterprise/actions/rooms";
import { deleteRoomAction } from "./app/enterprise/rooms/actions";
import { encrypt, decrypt, maskEmail, maskPhoneNumber } from "./utils/security/encryption";
import { randomUUID } from "crypto";

async function runSecurityValidation() {
  console.log("==================================================");
  console.log("🔒 STARTING ENTERPRISE SECURITY & COMPLIANCE SUITE");
  console.log("==================================================");

  if (!db) {
    console.error("Database adapter not initialized.");
    process.exit(1);
  }

  // 1. Setup Test organization and users
  console.log("\n[1/5] Setting Up Seeding Security Cohorts...");
  const orgId = "00000000-0000-0000-0000-000000000001";
  const roomId = "11111111-1111-1111-1111-111111111111";

  // Clean existing test data in correct dependency order
  try {
    await db.delete(emailLogs).where(eq(emailLogs.organizationId, orgId));
    await db.delete(candidateInvitations).where(eq(candidateInvitations.organizationId, orgId));
    await db.delete(securityAuditLogs).where(eq(securityAuditLogs.organizationId, orgId));
    await db.delete(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
    await db.delete(interviewRooms).where(eq(interviewRooms.organizationId, orgId));
    
    // Select users to clean up recruiters first (due to foreign key constraint)
    const usersToClean = await db.select({ id: users.id }).from(users).where(eq(users.organizationId, orgId));
    if (usersToClean.length > 0) {
      const userIds = usersToClean.map(u => u.id);
      const { inArray } = await import("drizzle-orm");
      await db.delete(recruiters).where(inArray(recruiters.id, userIds));
    }
    
    await db.delete(users).where(eq(users.organizationId, orgId));
    await db.delete(organizations).where(eq(organizations.id, orgId));
  } catch (e: any) {
    console.error("Cleanup error during setup:", e.message || e);
    if (e.cause) {
      console.error("Cause details:", e.cause.message || e.cause);
    }
    throw e;
  }

  // Insert test organization
  await db.insert(organizations).values({
    id: orgId,
    name: "Security Auditing Org",
    slug: "security-auditing-org",
    ownerId: "12345678-1234-1234-1234-123456789012" // dummy owner
  });

  // Seed Admin, Recruiter, Hiring Manager, Observer users
  const adminId = randomUUID();
  const recruiterId = randomUUID();
  const managerId = randomUUID();
  const observerId = randomUUID();

  const userSeed = [
    { id: adminId, email: "admin-test@test.com", fullName: "Test Admin", role: "admin", organizationId: orgId },
    { id: recruiterId, email: "recruiter-test@test.com", fullName: "Test Recruiter", role: "manager", organizationId: orgId },
    { id: managerId, email: "manager-test@test.com", fullName: "Test Manager", role: "manager", organizationId: orgId },
    { id: observerId, email: "observer-test@test.com", fullName: "Test Observer", role: "candidate", organizationId: orgId }
  ];

  for (const u of userSeed) {
    await db.insert(users).values(u);
    // Recruiter record link
    await db.insert(recruiters).values({ id: u.id, department: "Engineering" });
  }

  // Insert memberships
  await db.insert(organizationMembers).values([
    { organizationId: orgId, userId: adminId, role: "admin" },
    { organizationId: orgId, userId: recruiterId, role: "recruiter" },
    { organizationId: orgId, userId: managerId, role: "hiring_manager" },
    { organizationId: orgId, userId: observerId, role: "observer" }
  ]);

  // Insert a test room
  await db.insert(interviewRooms).values({
    id: roomId,
    organizationId: orgId,
    createdBy: adminId,
    name: "Security DSA Room",
    roomCode: "SEC-DSA-CODE",
    status: "active",
    roomConfig: { roleTitle: "Security DSA Engineer" }
  });

  console.log("✓ Seeding complete. Users Admin, Recruiter, Hiring Manager, Observer linked.");

  // 2. Penetration Check: Observer Access Tests
  console.log("\n[2/5] Running Observer Penetration Checks...");
  
  // Set Observer role in mock context
  setMockUserOverride({
    id: observerId,
    email: "observer-test@test.com",
    user_metadata: { role: "observer" }
  });

  console.log("  - Attempting candidate invitation as Observer...");
  const obsInviteRes = await inviteCandidateAction(roomId, "cand-sec@test.com", "Security Candidate");
  if (obsInviteRes.success) {
    console.error("❌ PENETRATION FAILURE: Observer was allowed to invite candidate!");
    process.exit(1);
  } else {
    console.log(`  ✓ Blocked successfully. Reason: ${obsInviteRes.error}`);
  }

  console.log("  - Attempting room deletion as Observer...");
  const obsDeleteRes = await deleteRoomAction(roomId);
  if (obsDeleteRes.success) {
    console.error("❌ PENETRATION FAILURE: Observer was allowed to delete room!");
    process.exit(1);
  } else {
    console.log(`  ✓ Blocked successfully. Reason: ${obsDeleteRes.error}`);
  }

  // 3. Penetration Check: Hiring Manager Access Tests
  console.log("\n[3/5] Running Hiring Manager Penetration Checks...");

  setMockUserOverride({
    id: managerId,
    email: "manager-test@test.com",
    user_metadata: { role: "hiring_manager" }
  });

  console.log("  - Attempting room deletion as Hiring Manager (Should fail)...");
  const hmDeleteRes = await deleteRoomAction(roomId);
  if (hmDeleteRes.success) {
    console.error("❌ PENETRATION FAILURE: Hiring Manager was allowed to delete room!");
    process.exit(1);
  } else {
    console.log(`  ✓ Blocked successfully. Reason: ${hmDeleteRes.error}`);
  }

  console.log("  - Attempting candidate invitation as Hiring Manager (Should pass)...");
  const hmInviteRes = await inviteCandidateAction(roomId, "cand-hm@test.com", "HM Candidate");
  if (!hmInviteRes.success) {
    console.error(`❌ FUNCTIONALITY FAILURE: Hiring Manager failed to invite candidate: ${hmInviteRes.error}`);
    process.exit(1);
  } else {
    console.log("  ✓ Allowed successfully.");
  }

  // 4. Admin Execution & Audit Logging Checks
  console.log("\n[4/5] Running Admin Authorization & Audit Logging Checks...");

  setMockUserOverride({
    id: adminId,
    email: "admin-test@test.com",
    user_metadata: { role: "admin" }
  });

  console.log("  - Attempting candidate invitation as Admin...");
  const adminInviteRes = await inviteCandidateAction(roomId, "cand-admin@test.com", "Admin Candidate");
  if (!adminInviteRes.success) {
    console.error(`❌ FUNCTIONALITY FAILURE: Admin failed to invite candidate: ${adminInviteRes.error}`);
    process.exit(1);
  } else {
    console.log("  ✓ Allowed successfully.");
  }

  console.log("  - Checking generated security audit logs in DB...");
  const logs = await db.select().from(securityAuditLogs).where(eq(securityAuditLogs.organizationId, orgId));
  console.log(`  - Total Audit Logs Recorded: ${logs.length}`);
  
  const actions = logs.map(l => l.action);
  console.log(`  - Logged Actions: [${actions.join(", ")}]`);

  if (!actions.includes("invite_candidate")) {
    console.error("❌ AUDIT LOG FAILURE: invite_candidate action was not logged in security_audit_logs!");
    process.exit(1);
  }
  console.log("  ✓ Audit logs successfully recorded in database.");

  // 5. PII Encryption & Masking Checks
  console.log("\n[5/5] Verifying PII Encryption & Masking Integrity...");
  
  const originalPII = "Devon Wheeler (Candidate) phone: +1-555-0199 resume: Senior Fullstack DSA specialist.";
  const ciphertext = encrypt(originalPII);
  
  console.log(`  - Original text: "${originalPII}"`);
  console.log(`  - Ciphertext:    "${ciphertext}"`);

  if (ciphertext.includes("Devon Wheeler") || ciphertext.includes("+1-555-0199")) {
    console.error("❌ ENCRYPTION FAILURE: Ciphertext contains raw PII plaintext!");
    process.exit(1);
  }
  console.log("  ✓ Confirmed plaintext is encrypted (unreadable hex string).");

  const decryptedText = decrypt(ciphertext);
  console.log(`  - Decrypted:     "${decryptedText}"`);
  if (decryptedText !== originalPII) {
    console.error("❌ DECRYPTION FAILURE: Decrypted text does not match original plaintext!");
    process.exit(1);
  }
  console.log("  ✓ Confirmed successful decryption.");

  // Masking tests
  const email = "candidate-alex-rivera@hiring.com";
  const maskedEmail = maskEmail(email);
  console.log(`  - Masked email:  ${email} -> ${maskedEmail}`);
  if (maskedEmail !== "c*******************a@hiring.com") {
    console.error(`❌ MASKING FAILURE: Email masking incorrect! Got: ${maskedEmail}`);
    process.exit(1);
  }

  const phone = "+1987654321";
  const maskedPhone = maskPhoneNumber(phone);
  console.log(`  - Masked phone:  ${phone} -> ${maskedPhone}`);
  if (maskedPhone !== "+1******321") {
    console.error(`❌ MASKING FAILURE: Phone masking incorrect! Got: ${maskedPhone}`);
    process.exit(1);
  }

  console.log("\n🎉 ENTERPRISE SECURITY & COMPLIANCE VALIDATION PASSED!");
  
  // Cleanup test data in correct dependency order
  try {
    await db.delete(emailLogs).where(eq(emailLogs.organizationId, orgId));
    await db.delete(candidateInvitations).where(eq(candidateInvitations.organizationId, orgId));
    await db.delete(securityAuditLogs).where(eq(securityAuditLogs.organizationId, orgId));
    await db.delete(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
    await db.delete(interviewRooms).where(eq(interviewRooms.organizationId, orgId));

    const usersToClean = await db.select({ id: users.id }).from(users).where(eq(users.organizationId, orgId));
    if (usersToClean.length > 0) {
      const userIds = usersToClean.map(u => u.id);
      const { inArray } = await import("drizzle-orm");
      await db.delete(recruiters).where(inArray(recruiters.id, userIds));
    }

    await db.delete(users).where(eq(users.organizationId, orgId));
    await db.delete(organizations).where(eq(organizations.id, orgId));
    console.log("✓ Cleaned up security audit test seeds.");
  } catch (e: any) {
    console.error("Cleanup error at end:", e.message || e);
  }
}

runSecurityValidation();
