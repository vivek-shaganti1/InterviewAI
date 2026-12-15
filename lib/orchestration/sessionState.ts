// ════════════════════════════════════════════════════════════════
// Server-side interview state: which questions were asked, which were
// answered, and what comes next. Built only from rows the server wrote
// (question_issued events, evaluation reports, coding reviews); nothing here
// comes from the candidate's browser. Pure functions, unit-tested.
// ════════════════════════════════════════════════════════════════

export interface IssuedQuestion {
  index: number;
  questionText: string;
  questionType: "text" | "coding";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored jsonb
  codingMetadata: any | null;
  /** Interview phase when it was asked; null on rows saved before this existed. */
  state: string | null;
}

export interface StoredAnswer {
  /** Null on rows saved before the index was stored; matched by text instead. */
  index: number | null;
  question: string;
  answer: string;
  /** 0-10, or null when the answer could not be scored. */
  score: number | null;
  createdAt: Date | string | null;
}

export interface HistoryItem {
  index: number;
  question: string;
  answer: string;
  score: number | null;
}

/** Event metadata -> issued questions, one per index, in order. */
export function parseIssued(metadatas: unknown[]): IssuedQuestion[] {
  const byIndex = new Map<number, IssuedQuestion>();
  for (const raw of metadatas) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored jsonb
    const m = (raw ?? {}) as any;
    const text = m.questionText || m.message;
    if (typeof text !== "string" || !text) continue;
    const index = Number.isInteger(m.index) && m.index >= 0 ? m.index : 0;
    byIndex.set(index, {
      index,
      questionText: text,
      questionType: m.questionType === "coding" ? "coding" : "text",
      codingMetadata: m.codingMetadata ?? null,
      state: typeof m.state === "string" ? m.state : null,
    });
  }
  return [...byIndex.values()].sort((a, b) => a.index - b.index);
}

const time = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);

export interface SessionProgress {
  issued: IssuedQuestion[];
  history: HistoryItem[];
  /** The question waiting for an answer, if any. */
  pending: IssuedQuestion | null;
  /** Index the next new question gets. */
  nextIndex: number;
}

export function buildProgress(issued: IssuedQuestion[], answers: StoredAnswer[]): SessionProgress {
  const taken = new Map<number, StoredAnswer>();
  const unplaced: StoredAnswer[] = [];
  const ordered = [...answers].sort((a, b) => time(a.createdAt) - time(b.createdAt));

  for (const a of ordered) {
    if (a.index !== null && Number.isInteger(a.index) && a.index >= 0) {
      if (!taken.has(a.index)) taken.set(a.index, a); // first answer wins
    } else {
      unplaced.push(a);
    }
  }
  for (const a of unplaced) {
    const match = issued.find((q) => !taken.has(q.index) && (q.questionText === a.question || q.questionText.startsWith(`Coding challenge: ${a.question.split(":")[0]}. `)));
    let index = match?.index ?? 0;
    if (!match) while (taken.has(index)) index++;
    taken.set(index, a);
  }

  const textAt = new Map(issued.map((q) => [q.index, q.questionText]));
  const history = [...taken.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, a]) => ({ index, question: textAt.get(index) ?? a.question, answer: a.answer, score: a.score }));

  const last = issued[issued.length - 1] ?? null;
  const pending = last && !taken.has(last.index) ? last : null;
  const highest = Math.max(-1, ...issued.map((q) => q.index), ...taken.keys());
  return { issued, history, pending, nextIndex: highest + 1 };
}

export type AnswerCheck =
  | { ok: true; question: IssuedQuestion }
  | { ok: false; status: number; code: "QUESTION_NOT_ISSUED" | "ALREADY_ANSWERED" | "WRONG_TYPE" };

/** May an answer to question `index` be accepted now? */
export function checkAnswer(progress: SessionProgress, index: unknown, type: "text" | "coding"): AnswerCheck {
  const i = typeof index === "number" ? index : NaN;
  const question = progress.issued.find((q) => q.index === i);
  if (!question) return { ok: false, status: 409, code: "QUESTION_NOT_ISSUED" };
  if (progress.history.some((h) => h.index === i)) return { ok: false, status: 409, code: "ALREADY_ANSWERED" };
  if (progress.pending?.index !== i) return { ok: false, status: 409, code: "QUESTION_NOT_ISSUED" };
  if (question.questionType !== type) return { ok: false, status: 409, code: "WRONG_TYPE" };
  return { ok: true, question };
}

/** Grace after the room's time limit, so an answer in flight is not lost. */
export const TIME_GRACE_MS = 5 * 60_000;
export const DEFAULT_DURATION_MIN = 45;

export function isTimeUp(startedAt: Date | string | null, durationMinutes: unknown, now = Date.now()): boolean {
  if (!startedAt) return false;
  const d = Number(durationMinutes);
  const minutes = Number.isFinite(d) && d > 0 ? d : DEFAULT_DURATION_MIN;
  return now - time(startedAt) > minutes * 60_000 + TIME_GRACE_MS;
}

/** Longest answer accepted, in characters (about 3,000 words). */
export const MAX_ANSWER_CHARS = 20_000;
