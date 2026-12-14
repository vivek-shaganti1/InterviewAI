'use server'

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/adapters/postgres";
import {
  assessmentIntegritySummary,
  auditTrail,
  candidates,
  hiringDecisions,
  interviewRooms,
  interviewSessions,
  organizations,
  recruiterNotes,
  roomCandidates,
} from "@/lib/db/schema";
import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { sendEmail } from "@/lib/email/resend";
import { buildCandidateOutcomeTemplate } from "@/lib/email/templates/candidate-outcome";
import {
  ACTION_LABELS,
  DECISION_ACTIONS,
  HIRING_DECISION_AUDIT_ACTION,
  MAX_REASON_LENGTH,
  PIPELINE_STAGES,
  STAGE_LABELS,
  STORED_VALUE,
  TRANSITIONS,
  isIntegrityFlagged,
  overridesAi as computeOverridesAi,
  resolveStage,
  sanitizeRubric,
  stageFromStored,
  validateDecision,
  type HiringDecisionAuditMetadata,
  type PipelineStage,
} from "@/lib/hiring/pipeline";

/**
 * The permission that gates human hiring decisions. `override_score` is the
 * existing "may overrule the AI evaluation" permission: admin and recruiter
 * hold it; hiring_manager and observer do not.
 */
const DECISION_PERMISSION = "override_score" as const;

const InputSchema = z.object({
  roomCandidateId: z.string().uuid(),
  candidateId: z.string().uuid(),
  expectedStage: z.enum(PIPELINE_STAGES),
  action: z.enum(DECISION_ACTIONS),
  reason: z.string().max(MAX_REASON_LENGTH).optional().nullable(),
  rubric: z.record(z.string(), z.unknown()).optional().nullable(),
  notifyCandidate: z.boolean().optional().default(false),
  // Generated once per confirmation dialog on the client. A retried or
  // double-submitted request with the same id is applied at most once.
  requestId: z.string().uuid(),
});

export type RecordHiringDecisionInput = z.input<typeof InputSchema>;

export type RecordHiringDecisionResult =
  | { ok: true; stage: PipelineStage; duplicate: boolean; notified: boolean | null; notifyError?: string }
  | { ok: false; error: string; conflict?: boolean; currentStage?: PipelineStage };

class DecisionError extends Error {
  constructor(message: string, public extra: { conflict?: boolean; currentStage?: PipelineStage } = {}) {
    super(message);
  }
}

export async function recordHiringDecision(raw: RecordHiringDecisionInput): Promise<RecordHiringDecisionResult> {
  const auth = await verifyUserPermission(DECISION_PERMISSION);
  if (!auth.authorized || !auth.orgId || !auth.user) {
    return { ok: false, error: auth.error || "You do not have permission to make hiring decisions." };
  }
  const orgId = auth.orgId;
  const userId: string = auth.user.id;
  const userEmail: string | null = auth.userEmail ?? auth.user.email ?? null;
  const role: string | null = auth.role ?? null;

  const parsed = InputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Invalid decision request." };
  }
  const input = parsed.data;
  const reason = input.reason?.trim() || null;
  const rubric = sanitizeRubric(input.rubric);

  let ipAddress: string | null = null;
  let userAgent: string | null = null;
  try {
    const h = await headers();
    ipAddress = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
    userAgent = h.get("user-agent");
  } catch {
    // outside a request context
  }

  type Committed = {
    duplicate: boolean;
    stage: PipelineStage;
    metadata?: HiringDecisionAuditMetadata;
    roomId?: string;
    candidateEmail?: string;
    candidateName?: string | null;
    roleTitle?: string;
  };

  let committed: Committed;
  try {
    committed = await db.transaction(async (tx) => {
      // 1. Lock the candidate's pipeline row. Concurrent decisions on the same
      //    candidate serialize here, so a double click cannot apply twice.
      const [rc] = await tx
        .select({
          id: roomCandidates.id,
          roomId: roomCandidates.roomId,
          sessionId: roomCandidates.sessionId,
          status: roomCandidates.status,
          pipelineStatus: roomCandidates.pipelineStatus,
          overallScore: roomCandidates.overallScore,
          candidateEmail: roomCandidates.candidateEmail,
          candidateName: roomCandidates.candidateName,
          roomName: interviewRooms.name,
        })
        .from(roomCandidates)
        .innerJoin(interviewRooms, eq(interviewRooms.id, roomCandidates.roomId))
        .where(and(eq(roomCandidates.id, input.roomCandidateId), eq(interviewRooms.organizationId, orgId)))
        .limit(1)
        .for("update", { of: roomCandidates });
      if (!rc) throw new DecisionError("Candidate not found.");
      if (!rc.sessionId) throw new DecisionError("This candidate has not been interviewed yet.");

      // 2. The session must belong to this org and to the candidate the UI showed.
      const [session] = await tx
        .select({
          id: interviewSessions.id,
          candidateId: interviewSessions.candidateId,
          overallScore: interviewSessions.overallScore,
          integrityStatus: interviewSessions.integrityStatus,
          roleAppliedFor: interviewSessions.roleAppliedFor,
        })
        .from(interviewSessions)
        .where(and(eq(interviewSessions.id, rc.sessionId), eq(interviewSessions.organizationId, orgId)))
        .limit(1);
      if (!session || session.candidateId !== input.candidateId) throw new DecisionError("Candidate not found.");

      // 3. Idempotency: this exact request was already applied.
      const [prior] = await tx
        .select({ metadata: auditTrail.metadata })
        .from(auditTrail)
        .where(and(
          eq(auditTrail.organizationId, orgId),
          eq(auditTrail.action, HIRING_DECISION_AUDIT_ACTION),
          eq(auditTrail.candidateId, input.candidateId),
          sql`${auditTrail.metadata}->>'requestId' = ${input.requestId}`,
        ))
        .limit(1);
      if (prior) {
        return { duplicate: true, stage: (prior.metadata as HiringDecisionAuditMetadata).to };
      }

      // 4. Current stage, from the stored value plus the AI's signals.
      const [[aiRow], [integrity], [candidateRow]] = await Promise.all([
        tx.select({
          decision: hiringDecisions.decision,
          confidenceScore: hiringDecisions.confidenceScore,
        })
          .from(hiringDecisions)
          .where(and(eq(hiringDecisions.sessionId, session.id), eq(hiringDecisions.organizationId, orgId)))
          .orderBy(desc(hiringDecisions.createdAt))
          .limit(1),
        tx.select({ riskLevel: assessmentIntegritySummary.riskLevel })
          .from(assessmentIntegritySummary)
          .where(eq(assessmentIntegritySummary.sessionId, session.id))
          .limit(1),
        tx.select({ email: candidates.email, fullName: candidates.fullName })
          .from(candidates)
          .where(and(eq(candidates.id, input.candidateId), eq(candidates.organizationId, orgId)))
          .limit(1),
      ]);
      if (!candidateRow) throw new DecisionError("Candidate not found.");

      const aiDecision = aiRow?.decision ?? null;
      const current = resolveStage(stageFromStored(rc.pipelineStatus, rc.status), {
        aiDecision,
        integrityFlagged: isIntegrityFlagged({
          sessionIntegrityStatus: session.integrityStatus,
          riskLevel: integrity?.riskLevel,
        }),
      });

      const target = TRANSITIONS[input.action].to;
      if (current !== input.expectedStage) {
        // A second click (new request id) after the first one landed: the
        // candidate is already where this request wanted them. Do nothing.
        if (current === target) return { duplicate: true, stage: current };
        throw new DecisionError(
          `This candidate was updated by someone else and is now "${STAGE_LABELS[current]}". Review the latest state and try again.`,
          { conflict: true, currentStage: current },
        );
      }

      // 5. Validate the transition and the reason/notification rules.
      const check = validateDecision({
        from: current,
        action: input.action,
        aiDecision,
        reason,
        notifyCandidate: input.notifyCandidate,
      });
      if (!check.ok) throw new DecisionError(check.error);
      const to = check.to;

      // 6. Move the pipeline. The WHERE on the old value is a second guard on
      //    top of the row lock.
      const updated = await tx
        .update(roomCandidates)
        .set({ pipelineStatus: STORED_VALUE[to] })
        .where(and(eq(roomCandidates.id, rc.id), eq(roomCandidates.pipelineStatus, rc.pipelineStatus)))
        .returning({ id: roomCandidates.id });
      if (updated.length === 0) {
        throw new DecisionError("This candidate was updated by someone else. Refresh and try again.", { conflict: true });
      }

      const aiScore = session.overallScore ?? rc.overallScore ?? null;
      const overrides = computeOverridesAi(input.action, aiDecision);
      const metadata: HiringDecisionAuditMetadata = {
        version: 1,
        requestId: input.requestId,
        action: input.action,
        from: current,
        to,
        fromStored: rc.pipelineStatus,
        toStored: STORED_VALUE[to],
        aiDecision,
        aiScore,
        aiConfidence: aiRow?.confidenceScore ?? null,
        overridesAi: overrides,
        reason,
        rubric,
        notifyCandidate: input.notifyCandidate,
        decidedBy: userId,
        decidedByEmail: userEmail,
        decidedByRole: role,
        sessionId: session.id,
        roomCandidateId: rc.id,
        message: `${ACTION_LABELS[input.action]}: ${STAGE_LABELS[current]} → ${STAGE_LABELS[to]}${overrides ? ` (overrides AI: ${aiDecision})` : ""}`,
      };

      // 7. Permanent, append-only record. History is never edited or deleted;
      //    a reversal is simply another row.
      await tx.insert(auditTrail).values({
        candidateId: input.candidateId,
        candidateEmail: candidateRow.email,
        organizationId: orgId,
        roomId: rc.roomId,
        action: HIRING_DECISION_AUDIT_ACTION,
        metadata,
        ipAddress,
        userAgent,
      });

      // 8. The reason also lands in the recruiter notes thread for the session.
      if (reason) {
        await tx.insert(recruiterNotes).values({
          organizationId: orgId,
          subjectId: rc.id,
          candidateId: rc.id,
          sessionId: session.id,
          authorId: userId,
          authorName: userEmail,
          authorInitials: userEmail ? userEmail.slice(0, 2).toUpperCase() : null,
          content: `[Decision: ${ACTION_LABELS[input.action]}${overrides ? " — overrides AI" : ""}] ${reason}`,
          tags: ["hiring_decision", input.action],
        });
      }

      return {
        duplicate: false,
        stage: to,
        metadata,
        roomId: rc.roomId,
        candidateEmail: candidateRow.email || rc.candidateEmail,
        candidateName: candidateRow.fullName || rc.candidateName,
        roleTitle: session.roleAppliedFor || rc.roomName,
      };
    });
  } catch (err) {
    if (err instanceof DecisionError) {
      return { ok: false, error: err.message, ...err.extra };
    }
    console.error("[recordHiringDecision] failed:", err);
    return { ok: false, error: "Failed to record the decision. Nothing was changed." };
  }

  if (committed.duplicate || !committed.metadata) {
    return { ok: true, stage: committed.stage, duplicate: true, notified: null };
  }
  const metadata = committed.metadata;

  // Mirror into the organization's security audit log (best effort; the
  // audit_trail row above is the authoritative, transactional record).
  await createAuditLog({
    userId,
    userEmail,
    organizationId: orgId,
    action: HIRING_DECISION_AUDIT_ACTION,
    targetType: "room_candidate",
    targetId: metadata.roomCandidateId,
    severity: metadata.overridesAi ? "warning" : "info",
    metadata,
  });

  // Optional, neutral candidate notification. Never includes scores, the AI
  // recommendation or the recruiter's reason.
  let notified: boolean | null = null;
  let notifyError: string | undefined;
  if (input.notifyCandidate && (input.action === "advance" || input.action === "reject") && committed.candidateEmail) {
    try {
      const [org] = await db.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, orgId)).limit(1);
      const tpl = buildCandidateOutcomeTemplate({
        outcome: input.action,
        candidateName: committed.candidateName || "",
        orgName: org?.name || "",
        roleTitle: committed.roleTitle || "",
      });
      const res = await sendEmail({
        to: committed.candidateEmail,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        type: "notification",
        organizationId: orgId,
        candidateId: input.candidateId,
        from: org?.name ? `${org.name} via InterviewAI <noreply@interviewai.qzz.io>` : undefined,
      });
      notified = !!res.success;
      if (!res.success) notifyError = typeof res.error === "string" ? res.error : "The email could not be sent.";
    } catch (e) {
      notified = false;
      notifyError = e instanceof Error ? e.message : "The email could not be sent.";
    }
  }

  revalidatePath(`/enterprise/candidates/${input.candidateId}`);
  revalidatePath("/enterprise/candidates");
  if (committed.roomId) revalidatePath(`/enterprise/rooms/${committed.roomId}`);

  return { ok: true, stage: committed.stage, duplicate: false, notified, ...(notifyError ? { notifyError } : {}) };
}
