// Run: node --import tsx --test lib/reporting/__tests__/reporting.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerAverages, attentionEvents, codingAverage, codingSubScores, eventSeconds, focusSeries,
  goodEyeContactShare, integrityScoreOf, scoreSeries,
} from "../metrics";
import { isCurrentReport, REPORT_FORMAT, reportDisposition, reportStoragePath } from "../storage";
import { buildReportData, buildReportDataFromEvaluations, mapDecision, type ReportInputs } from "../build-report-data";
import { ReportDataSchema } from "../schemas/report.schema";
import { pdfName, toPdfText } from "../pdf-text";
import { renderReportPdf } from "../services/render-pdf";
import { withoutHeadPositionGuesses } from "../engine";

const START = new Date("2026-01-01T10:00:00Z");
const at = (min: number) => new Date(START.getTime() + min * 60_000);
const answer = (score: number, min: number | null, degraded = false) => ({
  technicalScore: score, communicationScore: score, architectureScore: score, authenticityScore: score * 10,
  createdAt: min === null ? null : at(min), evidence: { degraded },
});
const inputs = (over: Partial<ReportInputs> = {}): ReportInputs => ({
  session: { id: "s1", startedAt: START, completedAt: at(30) },
  candidate: { fullName: "Test Person" },
  evaluations: [], codingReviews: [], telemetry: [], events: [], consensus: [], ...over,
});

test("scores are plotted only where they exist, at their real times", () => {
  const s = scoreSeries([answer(9, 22), answer(6, 4)], START);
  assert.deepEqual(s, { axis: "minutes", points: [{ x: 4, y: 60 }, { x: 22, y: 90 }] });
  assert.deepEqual(scoreSeries([], START).points, []);
  assert.equal(scoreSeries([answer(5, 3)], START).points.length, 1);
});

test("without usable times the question number is the axis", () => {
  assert.deepEqual(scoreSeries([answer(5, null), answer(7, null)], START), { axis: "question", points: [{ x: 1, y: 50 }, { x: 2, y: 70 }] });
  assert.equal(scoreSeries([answer(5, 1), answer(7, 2)], null).axis, "question");
  assert.equal(scoreSeries([answer(5, -1), answer(7, 2)], START).axis, "question");
});

test("unscored answers are neither plotted nor averaged", () => {
  const rows = [answer(8, 1), answer(0, 2, true), answer(6, 3)];
  assert.deepEqual(scoreSeries(rows, null).points, [{ x: 1, y: 80 }, { x: 3, y: 60 }]);
  const a = answerAverages(rows);
  assert.equal(a.technical, 70);
  assert.equal(a.authenticity, 70);
  assert.equal(a.unscoredCount, 1);
  assert.equal(answerAverages([answer(0, 1, true)]).technical, null);
  assert.equal(codingAverage([{ overallScore: 80 }, { overallScore: 0, aiReview: { degraded: true } }]), 80);
});

test("a real score of zero still counts", () => {
  assert.equal(answerAverages([answer(0, 1)]).technical, 0);
  assert.deepEqual(scoreSeries([answer(0, 1)], START).points, [{ x: 1, y: 0 }]);
});

test("focus readings keep gaps instead of bridging them", () => {
  const rows = [0, 5, 10, 15, 600, 605].map((s) => ({ timestamp: new Date(START.getTime() + s * 1000), focusScore: 80 }));
  const { points } = focusSeries(rows, START);
  assert.equal(points.filter((p) => p.gapBefore).length, 1);
  assert.ok(points.every((p) => p.y === 80));
  assert.deepEqual(focusSeries(rows, null).points, []);
});

test("proctoring numbers are null when nothing was recorded", () => {
  assert.equal(goodEyeContactShare([{ eyeContact: null }]), null);
  assert.equal(goodEyeContactShare([{ eyeContact: "HIGH" }, { eyeContact: "LOW" }]), 50);
  assert.equal(integrityScoreOf(null, [], []), null);
  assert.equal(integrityScoreOf(null, [{ focusScore: 50 }], []), 100);
  assert.equal(integrityScoreOf({ integrityScore: 40 }, [], []), 40);
});

test("looked-away events carry their time in the interview", () => {
  const events = attentionEvents([
    { eventType: "gaze_away_sustained", eventTimestamp: at(2).getTime() },
    { eventType: "tab_switch", eventTimestamp: at(1).getTime() },
    { eventType: "face_missing", eventTimestamp: 30 },
  ], START);
  assert.deepEqual(events.map((e) => [e.label, e.time]), [["Face not visible", "0:30"], ["Looked away", "2:00"]]);
  assert.equal(eventSeconds({ eventType: "x", eventTimestamp: at(2).getTime() }, null), null);
});

test("coding components that were not assessed are null", () => {
  const partial = { correctness_score: 90, code_quality_score: 0, explanation_score: 0, time_complexity_score: 70, scoring_basis: { code_quality: "not assessed - excluded", explanation: "not assessed - excluded" } };
  assert.deepEqual(codingSubScores(partial), { quality: null, solving: 90, complexity: 70, reasoning: null });
  assert.deepEqual(codingSubScores(null), { quality: null, solving: null, complexity: null, reasoning: null });
});

test("storage path is derived from paths and old URLs", () => {
  const base = "https://example.supabase.co/storage/v1/object";
  assert.equal(reportStoragePath("abc.pdf"), "abc.pdf");
  assert.equal(reportStoragePath(`${base}/public/reports/abc.pdf`), "abc.pdf");
  assert.equal(reportStoragePath(`${base}/sign/reports/abc.pdf?token=x`), "abc.pdf");
  assert.equal(reportStoragePath(`${base}/public/reports/org/a%20b.pdf`), "org/a b.pdf");
  for (const bad of [null, "", "  ", `${base}/public/avatars/abc.pdf`, `${base}/public/reports/%2e%2e%2fx.pdf`, "../x.pdf", "https://", `${base}/public/reports/%E0%A4%A`]) {
    assert.equal(reportStoragePath(bad), null, String(bad));
  }
});

test("saved copies from an older format or an unfinished interview are rebuilt", () => {
  assert.equal(isCurrentReport({ metadata: { overallScore: 1 }, generatedAt: at(40) }, at(30)), false);
  assert.equal(isCurrentReport({ metadata: null, generatedAt: at(40) }, null), false);
  assert.equal(isCurrentReport({ metadata: { format: REPORT_FORMAT }, generatedAt: at(20) }, at(30)), false);
  assert.equal(isCurrentReport({ metadata: { format: REPORT_FORMAT }, generatedAt: at(40) }, at(30)), true);
});

test("download header is valid for any name", () => {
  for (const name of ["Asha Rao", "प्रिया शर्मा", 'a"b\r\nX: y', "", "李 Wei"]) {
    const h = new Headers({ "Content-Disposition": reportDisposition(name, "attachment") });
    assert.match(h.get("Content-Disposition")!, /^attachment; filename="[A-Za-z0-9._-]+\.pdf"; filename\*=UTF-8''/);
  }
});

test("negative decisions are never read as positive", () => {
  assert.equal(mapDecision("No Hire"), "Reject");
  assert.equal(mapDecision("Strong No Hire"), "Reject");
  assert.equal(mapDecision("Strong Hire"), "Strongly Recommended");
  assert.equal(mapDecision("Hire"), "Recommended");
  assert.equal(mapDecision("Needs Review"), "Needs Review");
  assert.equal(mapDecision(null), "Not decided");
});

test("an empty session produces no invented values", () => {
  const d = ReportDataSchema.parse(buildReportData(inputs({ session: { id: "s1", overallScore: 0 } })));
  assert.equal(d.overallScore, null);
  assert.ok(Object.values(d.evaluation).every((v) => v === null));
  assert.equal(d.proctoring.integrityScore, null);
  assert.equal(d.proctoring.risk, null);
  assert.equal(d.interview.durationMins, null);
  assert.deepEqual(d.recommendation.strengths, []);
  assert.deepEqual(d.scoreOverTime.points, []);
});

test("posted evaluations keep their own scores", () => {
  const d = buildReportDataFromEvaluations(
    [{ technical_score: 4, communication_score: 6 }, { overall_score: 55 }, { technical_score: 0, degraded: true }], "A B", "REP-1");
  assert.equal(d.evaluation.technical, 40);
  assert.equal(d.evaluation.coding, 55);
  assert.equal(d.evaluation.authenticity, null);
  assert.equal(d.interview.unscoredAnswers, 1);
  assert.equal(buildReportDataFromEvaluations(undefined, "A", "R").evaluation.technical, null);
});

test("unsupported scripts are marked, not drawn wrong", () => {
  assert.deepEqual(toPdfText("Łukasz Nguyễn – café"), { text: "Lukasz Nguyen – café", lossy: false });
  assert.deepEqual(toPdfText("Hi प्रिया शर्मा ok"), { text: "Hi [?] ok", lossy: true });
  assert.equal(pdfName("తెలుగు").lossy, true);
});

test("stress and confidence never reach the report prompt", () => {
  assert.deepEqual(withoutHeadPositionGuesses({ focus: 1, stress_level: 2, rows: [{ stressLevel: "High", confidence: 3, t: 4 }] }), { focus: 1, rows: [{ t: 4 }] });
});

test("PDFs render with no scores, few scores and non-Latin names", async () => {
  const cases = [
    inputs(),
    inputs({ evaluations: [answer(7, 5)], decision: { decision: "No Hire", executiveSummary: "x ".repeat(6000) } }),
    inputs({ evaluations: [answer(7, 5), answer(9, 12)], candidate: { fullName: "प्रिया శర్మ 李" } }),
    inputs({ candidate: { fullName: "" } }),
  ];
  for (const c of cases) {
    const pdf = await renderReportPdf(buildReportData(c), "कंपनी Ltd");
    assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
    assert.ok(pdf.length > 2000);
  }
});
