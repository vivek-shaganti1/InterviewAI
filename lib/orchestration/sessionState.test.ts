import test from "node:test";
import assert from "node:assert/strict";
import { buildProgress, checkAnswer, isTimeUp, parseIssued, type StoredAnswer } from "./sessionState";

const issued = parseIssued([
  { index: 0, questionText: "Introduce yourself", questionType: "text", state: "INTRODUCTION" },
  { index: 1, questionText: "What is a mutex?", questionType: "text", state: "TECHNICAL" },
  { index: 2, questionText: "Coding challenge: Two Sum. Find two numbers.", questionType: "coding", codingMetadata: { title: "Two Sum" } },
]);
const ans = (index: number | null, question = "", score: number | null = 5, createdAt = "2026-01-01"): StoredAnswer => ({ index, question, answer: `a${index}`, score, createdAt });

test("the latest unanswered question is the one waiting", () => {
  const p = buildProgress(issued.slice(0, 2), [ans(0)]);
  assert.equal(p.pending?.index, 1);
  assert.equal(p.nextIndex, 2);
  assert.deepEqual(checkAnswer(p, 1, "text"), { ok: true, question: issued[1] });
});

test("a question that was never issued is refused", () => {
  const p = buildProgress(issued.slice(0, 2), [ans(0)]);
  for (const bad of [7, -1, "1", null, undefined, 1.5]) {
    const r = checkAnswer(p, bad, "text");
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.code, "QUESTION_NOT_ISSUED");
  }
});

test("a second answer to the same question is refused", () => {
  const p = buildProgress(issued.slice(0, 2), [ans(0), ans(1)]);
  const r = checkAnswer(p, 1, "text");
  assert.equal(!r.ok && r.code, "ALREADY_ANSWERED");
  assert.equal(p.pending, null);
  assert.equal(p.nextIndex, 2);
});

test("extra rows cannot replace the first answer", () => {
  const p = buildProgress(issued.slice(0, 1), [ans(0, "", 9, "2026-01-02"), ans(0, "", 3, "2026-01-01")]);
  assert.equal(p.history.length, 1);
  assert.equal(p.history[0].score, 3);
});

test("code cannot answer a text question, or the reverse", () => {
  const p = buildProgress(issued, [ans(0), ans(1)]);
  const r = checkAnswer(p, 2, "text");
  assert.equal(!r.ok && r.code, "WRONG_TYPE");
  assert.equal(checkAnswer(p, 2, "coding").ok, true);
});

test("the question text in history is the server's, not the answer row's", () => {
  const p = buildProgress(issued.slice(0, 1), [ans(0, "An easier question")]);
  assert.equal(p.history[0].question, "Introduce yourself");
});

test("rows saved before the index existed are matched by text", () => {
  const p = buildProgress(issued, [ans(null, "What is a mutex?"), ans(null, "Introduce yourself"), ans(null, "Two Sum")]);
  assert.deepEqual(p.history.map((h) => h.index), [0, 1, 2]);
  assert.equal(p.pending, null);
});

test("unscored answers stay null instead of counting as zero", () => {
  assert.equal(buildProgress(issued.slice(0, 1), [ans(0, "", null)]).history[0].score, null);
});

test("time limit has a short grace period and a default", () => {
  const start = new Date("2026-01-01T10:00:00Z");
  const at = (min: number) => start.getTime() + min * 60_000;
  assert.equal(isTimeUp(start, 30, at(34)), false);
  assert.equal(isTimeUp(start, 30, at(36)), true);
  assert.equal(isTimeUp(start, undefined, at(49)), false);
  assert.equal(isTimeUp(start, "nonsense", at(51)), true);
  assert.equal(isTimeUp(null, 30, at(500)), false);
});
