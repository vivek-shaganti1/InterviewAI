/**
 * Pure tests for the hiring pipeline state machine.
 * Run: node --import tsx --test lib/hiring/pipeline.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PIPELINE_STAGES,
  DECISION_ACTIONS,
  STORED_VALUE,
  TERMINAL_STAGES,
  TRANSITIONS,
  allowedActions,
  deriveCandidateStage,
  overridesAi,
  reasonRequired,
  resolveStage,
  sanitizeRubric,
  stageFromStored,
  validateDecision,
  validateTransition,
  isIntegrityFlagged,
} from "./pipeline";

test("legacy stored values map onto logical stages", () => {
  assert.equal(stageFromStored("applied", "invited"), "invited");
  assert.equal(stageFromStored("interview_in_progress", "joined"), "interviewing");
  assert.equal(stageFromStored("technical_review", "completed"), "ai_evaluated");
  assert.equal(stageFromStored("behavioral_review"), "ai_evaluated");
  assert.equal(stageFromStored("team_review"), "advanced");
  assert.equal(stageFromStored("shortlisted"), "advanced");
  assert.equal(stageFromStored("offered"), "offered");
  assert.equal(stageFromStored("hired"), "hired");
  assert.equal(stageFromStored("rejected"), "rejected");
  assert.equal(stageFromStored("archived"), "withdrawn");
  // Default pipeline value but the room row says the interview completed.
  assert.equal(stageFromStored("applied", "completed"), "ai_evaluated");
  assert.equal(stageFromStored("applied", "in_progress"), "interviewing");
  assert.equal(stageFromStored("something_unknown", null), "invited");
  assert.equal(stageFromStored(null, null), "invited");
});

test("every stored value round-trips to its stage (except derived needs_review)", () => {
  for (const stage of PIPELINE_STAGES) {
    const back = stageFromStored(STORED_VALUE[stage], stage === "invited" ? "invited" : undefined);
    assert.equal(back, stage === "needs_review" ? "ai_evaluated" : stage, stage);
  }
});

test("needs_review is derived from the AI label or integrity flags", () => {
  assert.equal(resolveStage("ai_evaluated", { aiDecision: "Hire" }), "ai_evaluated");
  assert.equal(resolveStage("ai_evaluated", { aiDecision: "Needs Review" }), "needs_review");
  assert.equal(resolveStage("ai_evaluated", { aiDecision: "Hire", integrityFlagged: true }), "needs_review");
  // Once a human has decided, the flags no longer move the stage.
  assert.equal(resolveStage("advanced", { aiDecision: "Needs Review", integrityFlagged: true }), "advanced");
  assert.equal(isIntegrityFlagged({ sessionIntegrityStatus: "FLAGGED" }), true);
  assert.equal(isIntegrityFlagged({ riskLevel: "High" }), true);
  assert.equal(isIntegrityFlagged({ riskLevel: "Medium", sessionIntegrityStatus: "GOOD" }), false);
});

test("deriveCandidateStage falls back to the session without a room row", () => {
  assert.equal(deriveCandidateStage({ hasRoomRow: false, sessionStatus: "completed" }), "ai_evaluated");
  assert.equal(deriveCandidateStage({ hasRoomRow: false, sessionStatus: "in_progress" }), "interviewing");
  assert.equal(deriveCandidateStage({ hasRoomRow: false, sessionStatus: "scheduled" }), "invited");
  assert.equal(deriveCandidateStage({ hasRoomRow: true, pipelineStatus: "technical_review", roomStatus: "completed" }, { aiDecision: "Needs Review" }), "needs_review");
  assert.equal(deriveCandidateStage({ hasRoomRow: true, pipelineStatus: "on_hold", roomStatus: "completed" }), "on_hold");
});

test("recruiter actions from an evaluated candidate", () => {
  for (const from of ["ai_evaluated", "needs_review"] as const) {
    assert.deepEqual(validateTransition(from, "advance"), { ok: true, to: "advanced" });
    assert.deepEqual(validateTransition(from, "hold"), { ok: true, to: "on_hold" });
    assert.deepEqual(validateTransition(from, "reject"), { ok: true, to: "rejected" });
    assert.deepEqual(validateTransition(from, "hire"), { ok: true, to: "offered" });
    assert.equal(validateTransition(from, "mark_hired").ok, false);
    assert.equal(validateTransition(from, "reopen").ok, false);
  }
});

test("no decisions before the interview is evaluated", () => {
  for (const from of ["invited", "interviewing"] as const) {
    assert.deepEqual(allowedActions(from), []);
    const r = validateTransition(from, "advance");
    assert.equal(r.ok, false);
  }
});

test("reversals are allowed and logged as new transitions", () => {
  assert.deepEqual(validateTransition("on_hold", "advance"), { ok: true, to: "advanced" });
  assert.deepEqual(validateTransition("advanced", "hold"), { ok: true, to: "on_hold" });
  assert.deepEqual(validateTransition("offered", "reject"), { ok: true, to: "rejected" });
  assert.deepEqual(validateTransition("offered", "mark_hired"), { ok: true, to: "hired" });
});

test("terminal stages only allow an explicit reopen; hired is final", () => {
  assert.deepEqual(allowedActions("hired"), []);
  assert.deepEqual(allowedActions("rejected"), ["reopen"]);
  assert.deepEqual(allowedActions("withdrawn"), ["reopen"]);
  assert.deepEqual(validateTransition("rejected", "reopen"), { ok: true, to: "ai_evaluated" });
  assert.equal(validateTransition("rejected", "advance").ok, false);
  assert.equal(validateTransition("hired", "reject").ok, false);
  for (const t of TERMINAL_STAGES) assert.equal(validateTransition(t, "hold").ok, false);
});

test("no action targets a derived or pre-interview stage", () => {
  for (const a of DECISION_ACTIONS) {
    assert.ok(!["needs_review", "invited", "interviewing"].includes(TRANSITIONS[a].to), a);
  }
});

test("override detection", () => {
  assert.equal(overridesAi("hire", "No Hire"), true);
  assert.equal(overridesAi("advance", "Strong No Hire"), true);
  assert.equal(overridesAi("reject", "Strong Hire"), true);
  assert.equal(overridesAi("reject", "Hire"), true);
  assert.equal(overridesAi("hire", "Hire"), false);
  assert.equal(overridesAi("reject", "No Hire"), false);
  assert.equal(overridesAi("hold", "No Hire"), false);
  assert.equal(overridesAi("hire", "Borderline"), false);
  assert.equal(overridesAi("reject", "Needs Review"), false);
  assert.equal(overridesAi("advance", null), false);
});

test("reason rules: every reject, every override, every reopen", () => {
  assert.equal(reasonRequired("reject", "No Hire"), true);
  assert.equal(reasonRequired("reject", null), true);
  assert.equal(reasonRequired("hire", "No Hire"), true);
  assert.equal(reasonRequired("reopen", "Hire"), true);
  assert.equal(reasonRequired("hire", "Strong Hire"), false);
  assert.equal(reasonRequired("hold", "Strong No Hire"), false);

  assert.equal(validateDecision({ from: "ai_evaluated", action: "reject", aiDecision: "No Hire", reason: "" }).ok, false);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "reject", aiDecision: "No Hire", reason: "  short  " }).ok, false);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "reject", aiDecision: "No Hire", reason: "Weak system design answers." }).ok, true);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "hire", aiDecision: "No Hire", reason: null }).ok, false);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "hire", aiDecision: "Hire", reason: null }).ok, true);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "hire", aiDecision: "Hire", reason: "x".repeat(2001) }).ok, false);
});

test("candidate notification only for advance / reject", () => {
  assert.equal(validateDecision({ from: "ai_evaluated", action: "advance", aiDecision: "Hire", reason: "", notifyCandidate: true }).ok, true);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "hire", aiDecision: "Hire", reason: "", notifyCandidate: true }).ok, false);
  assert.equal(validateDecision({ from: "ai_evaluated", action: "hold", aiDecision: "Hire", reason: "", notifyCandidate: true }).ok, false);
});

test("rubric sanitization keeps integer 1-5 for known keys only", () => {
  assert.deepEqual(sanitizeRubric({ technical: 4, communication: "5", problemSolving: 0, culture: 6, extra: 3 }), { technical: 4, communication: 5 });
  assert.deepEqual(sanitizeRubric({ technical: 3.5 }), null);
  assert.equal(sanitizeRubric(null), null);
  assert.equal(sanitizeRubric({}), null);
});
