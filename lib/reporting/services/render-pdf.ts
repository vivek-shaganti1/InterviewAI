import PDFDocument from "pdfkit";
import type { ReportData } from "../schemas/report.schema";
import { formatClock, NOT_ENOUGH_DATA, NOT_MEASURED, type ChartSeries } from "../metrics";
import { pdfName, toPdfText, UNSUPPORTED_MARK } from "../pdf-text";

const C = {
  dark: "#05070F", green: "#00A862", neon: "#00FF87", orange: "#B45309", red: "#DC2626",
  card: "#F8FAFC", line: "#E2E8F0", text: "#0B0F19", muted: "#515D6C", white: "#FFFFFF",
};
const MARGIN = 36;
const GAP = 10;

type Doc = InstanceType<typeof PDFDocument>;
type Box = { x: number; y: number; w: number; h: number };

const MAX_LISTED_EVENTS = 12;

/** Renders the report locally. No network, no database. */
export function renderReportPdf(data: ReportData, companyName: string | null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: MARGIN, bottom: 48, left: MARGIN, right: MARGIN },
      bufferPages: true,
      info: { Title: `Interview report - ${data.candidate.name}`, Author: "InterviewAI" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    try {
      draw(doc, data, companyName);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function draw(doc: Doc, data: ReportData, companyName: string | null) {
  const W = doc.page.width;
  const H = doc.page.height;
  const inner = W - MARGIN * 2;

  let lossy = false;
  const t = (value: string) => {
    const r = toPdfText(value);
    lossy ||= r.lossy;
    return r.text;
  };
  const name = pdfName(data.candidate.name);
  lossy ||= name.lossy;

  const or = (value: string | null, fallback: string) => (value === null ? fallback : t(value));
  const outOf100 = (v: number | null) => (v === null ? NOT_MEASURED : `${v}/100`);
  const percent = (v: number | null) => (v === null ? NOT_MEASURED : `${v}%`);
  const count = (v: number | null) => (v === null ? NOT_MEASURED : String(v));
  const company = companyName ? t(companyName) : "Not recorded";
  const role = or(data.candidate.role, "Not recorded");
  const email = or(data.candidate.email, "Not provided");
  const decisionColor = (d: string) =>
    d === "Reject" ? C.red : d === "Recommended" || d === "Strongly Recommended" ? C.green : C.orange;

  // `height` clips to whole lines with an ellipsis, so a card can never overflow.
  const put = (s: string, x: number, y: number, o: {
    size?: number; bold?: boolean; color?: string; width?: number; height?: number;
    align?: "left" | "center" | "right"; lineGap?: number;
  } = {}) => {
    doc.font(o.bold ? "Helvetica-Bold" : "Helvetica").fontSize(o.size ?? 8).fillColor(o.color ?? C.text);
    doc.text(s, x, y, {
      width: o.width, height: o.height, align: o.align, lineGap: o.lineGap ?? 1,
      ellipsis: o.height !== undefined, lineBreak: o.width !== undefined,
    });
  };
  const card = (b: Box, title: string): Box => {
    doc.roundedRect(b.x, b.y, b.w, b.h, 4).fillAndStroke(C.card, C.line);
    put(title, b.x + 8, b.y + 8, { size: 7, bold: true, width: b.w - 16, height: 9 });
    return { x: b.x + 8, y: b.y + 22, w: b.w - 16, h: b.h - 30 };
  };
  const rows = (b: Box, items: Array<[string, string]>, step = 13) => {
    items.forEach(([label, value], i) => {
      const y = b.y + i * step;
      put(label, b.x, y, { size: 7.5, color: C.muted, width: b.w * 0.55, height: 9 });
      const missing = value === NOT_MEASURED;
      put(value, b.x + b.w * 0.45, y, { size: 7.5, bold: !missing, color: missing ? C.muted : C.text, width: b.w * 0.55, height: 9, align: "right" });
    });
  };

  // ── Page 1: cover ────────────────────────────────────────────
  doc.rect(0, 0, W, H).fill(C.dark);
  doc.circle(W / 2, 190, 46).fill(C.green);
  put("AI", 0, 176, { size: 30, bold: true, color: C.dark, width: W, align: "center" });
  put("InterviewAI OS", 0, 270, { size: 28, bold: true, color: C.white, width: W, align: "center" });
  put("AI Interview Evaluation Report", 0, 308, { size: 12, color: C.neon, width: W, align: "center" });
  const cover = { x: 90, y: 370, w: W - 180, h: 130 };
  doc.roundedRect(cover.x, cover.y, cover.w, cover.h, 8).lineWidth(1.5).stroke(C.green);
  doc.lineWidth(1);
  put(name.text, cover.x + 14, cover.y + 20, { size: 18, bold: true, color: C.white, width: cover.w - 28, height: 44, align: "center" });
  put(`Role applied for: ${role}`, cover.x + 14, cover.y + 72, { size: 10, color: C.line, width: cover.w - 28, height: 13, align: "center" });
  put(`Hiring company: ${company}`, cover.x + 14, cover.y + 92, { size: 10, color: C.line, width: cover.w - 28, height: 13, align: "center" });
  put(
    [`Report ID: ${t(data.reportId)}`, `Interview date: ${data.interview.date ?? "Not recorded"}`, `Generated on: ${data.generatedOn}`].join("\n"),
    0, 550, { size: 9, color: C.line, width: W, align: "center", lineGap: 5 },
  );
  put("CONFIDENTIAL - FOR INTERNAL HIRING TEAM USE ONLY", 0, 740, { size: 8, color: C.line, width: W, align: "center" });

  // ── Page 2: dashboard ────────────────────────────────────────
  doc.addPage();
  put("InterviewAI", MARGIN, MARGIN, { size: 18, bold: true, color: C.green });
  put("Evaluation summary", MARGIN, MARGIN + 6, { size: 9, color: C.muted, width: inner, align: "right" });
  let y = MARGIN + 30;

  const half = (inner - GAP) / 2;
  const profile = card({ x: MARGIN, y, w: half, h: 108 }, "CANDIDATE AND INTERVIEW");
  put(name.text, profile.x, profile.y, { size: 12, bold: true, width: profile.w, height: 15 });
  rows({ ...profile, y: profile.y + 19 }, [
    ["Role", role],
    ["Email", email],
    ["Date", data.interview.date ?? "Not recorded"],
    ["Duration", data.interview.durationMins === null ? NOT_MEASURED : `${data.interview.durationMins} min`],
  ], 13);

  const sx = MARGIN + half + GAP;
  doc.roundedRect(sx, y, half, 108, 4).fill(C.dark);
  const cx = sx + 54;
  const cy = y + 54;
  doc.lineWidth(7).circle(cx, cy, 34).stroke("#2A3342");
  if (data.overallScore !== null && data.overallScore > 0) {
    const end = -Math.PI / 2 + Math.min(0.9999, data.overallScore / 100) * Math.PI * 2;
    doc.arc(cx, cy, 34, -Math.PI / 2, end).stroke(C.neon);
  }
  doc.lineWidth(1);
  if (data.overallScore === null) {
    put("Not\nmeasured", cx - 30, cy - 9, { size: 8, color: C.white, width: 60, align: "center" });
  } else {
    put(String(data.overallScore), cx - 30, cy - 13, { size: 20, bold: true, color: C.white, width: 60, align: "center" });
    put("/ 100", cx - 30, cy + 9, { size: 7, color: C.line, width: 60, align: "center" });
  }
  const tx = sx + 104;
  const tw = half - 114;
  put("OVERALL AI SCORE", tx, y + 14, { size: 7, color: C.line, width: tw, height: 9 });
  put(data.overallLabel, tx, y + 25, { size: 13, bold: true, color: C.neon, width: tw, height: 16 });
  put("AI recommendation", tx, y + 50, { size: 7, color: C.line, width: tw, height: 9 });
  put(data.recommendation.decision, tx, y + 61, { size: 10, bold: true, color: C.white, width: tw, height: 13 });
  if (data.interview.unscoredAnswers > 0) {
    put(`${data.interview.unscoredAnswers} answer(s) could not be scored and are excluded.`, tx, y + 80, { size: 7, color: C.line, width: tw, height: 18 });
  }
  y += 108 + GAP;

  const e = data.evaluation;
  const areas: Array<[string, number | null]> = [
    ["Coding", e.coding], ["Technical answers", e.technical], ["System design", e.systemDesign],
    ["Communication", e.communication], ["Authenticity", e.authenticity],
  ];
  const chartH = 168;
  lineChart(doc, put, card({ x: MARGIN, y, w: half, h: chartH }, "SCORE OVER TIME (PER ANSWER)"), data.scoreOverTime, true);
  lineChart(doc, put, card({ x: sx, y, w: half, h: chartH }, "CAMERA FOCUS OVER TIME"), data.focusOverTime, false);
  y += chartH + GAP;
  radarChart(doc, put, card({ x: MARGIN, y, w: half, h: chartH }, "SKILL DISTRIBUTION"), areas);
  barChart(doc, put, card({ x: sx, y, w: half, h: chartH }, "EVALUATION BREAKDOWN (OUT OF 100)"), areas);
  y += chartH + GAP;

  const p = data.proctoring;
  rows(card({ x: MARGIN, y, w: half, h: 130 }, "PROCTORING"), [
    ["Integrity score", outOf100(p.integrityScore)],
    ["Average camera focus", percent(p.averageFocus)],
    ["Good eye contact", percent(p.goodEyeContact)],
    ["Tab switches", count(p.tabSwitches)],
    ["Fullscreen exits", count(p.fullscreenExits)],
    ["Copy / paste attempts", count(p.copyPasteAttempts)],
    ["Risk", p.risk ?? NOT_MEASURED],
  ]);
  rows(card({ x: sx, y, w: half, h: 130 }, "INTERVIEW"), [
    ["Questions answered", String(data.interview.questionsAnswered)],
    ["Answers not scored", String(data.interview.unscoredAnswers)],
    ["Answers scoring 70 or more", count(data.interview.strongAnswers)],
    ["Coding submissions", String(data.interview.codingSubmissions)],
    ["Speech clarity", NOT_MEASURED],
    ["Typing consistency", NOT_MEASURED],
    ["Global rank / percentile", NOT_MEASURED],
  ]);
  y += 130 + GAP;
  put(
    `Camera focus and eye contact are estimates from the webcam. "${NOT_MEASURED}" means no reading was taken; nothing is filled in.`,
    MARGIN, y, { size: 7, color: C.muted, width: inner },
  );

  // ── Page 3+: details. Long text flows on to further pages. ───
  doc.addPage();
  doc.y = MARGIN;
  const bottom = () => H - doc.page.margins.bottom;
  const heading = (title: string) => {
    if (doc.y + 60 > bottom()) { doc.addPage(); doc.y = MARGIN; }
    const top = doc.y;
    doc.rect(MARGIN, top, 3, 13).fill(C.green);
    put(title, MARGIN + 10, top + 1, { size: 11, bold: true, width: inner - 10 });
    doc.y = top + 20;
  };
  const para = (s: string, o: { bold?: boolean; color?: string; indent?: number } = {}) => {
    const indent = o.indent ?? 0;
    put(s, MARGIN + indent, doc.y, { size: 9, bold: o.bold, color: o.color, width: inner - indent, lineGap: 2 });
    doc.y += 4;
  };
  const list = (items: string[], empty: string) => {
    if (items.length === 0) return para(empty, { color: C.muted });
    for (const item of items) para(`•  ${t(item)}`, { indent: 6 });
  };
  const end = () => { doc.y += 8; };

  put("Detailed interview analysis", MARGIN, doc.y, { size: 16, bold: true, width: inner });
  doc.y += 10;

  heading("Executive summary");
  para(or(data.executiveSummary, "No summary was recorded."), { color: data.executiveSummary ? C.text : C.muted });
  end();

  heading("Recommendation");
  para(`AI recommendation: ${data.recommendation.decision}`, { bold: true, color: decisionColor(data.recommendation.decision) });
  if (data.recommendation.whyPassed) para(`In favour: ${t(data.recommendation.whyPassed)}`);
  if (data.recommendation.whyFailed) para(`Against: ${t(data.recommendation.whyFailed)}`);
  end();

  heading("Strengths");
  list(data.recommendation.strengths, "None recorded.");
  end();
  heading("Areas of improvement");
  list(data.recommendation.improvements, "None recorded.");
  end();

  heading("AI agent notes");
  const notes: Array<[string, string | null]> = [
    ["Technical", data.agents.technical], ["Behavioral", data.agents.behavioral],
    ["Authenticity", data.agents.authenticity], ["Recruiter", data.agents.recruiter],
  ];
  for (const [label, note] of notes) {
    para(`${label}: ${or(note, "No note recorded.")}`, { color: note ? C.text : C.muted });
  }
  end();

  heading("Proctoring");
  para(`${p.risk ?? "Risk not measured"}. ${t(p.explanation)}`);
  if (p.attentionEvents.length > 0) {
    para("Camera events (time in interview):", { bold: true });
    list(p.attentionEvents.slice(0, MAX_LISTED_EVENTS).map((ev) => `${ev.time}  ${ev.label}`), "");
    const more = p.attentionEvents.length - MAX_LISTED_EVENTS;
    if (more > 0) para(`and ${more} more in the interview replay.`, { color: C.muted });
  }
  end();

  if (data.candidate.resumeExcerpt) {
    heading("Resume excerpt");
    para(t(data.candidate.resumeExcerpt));
  }

  // ── Footers ──────────────────────────────────────────────────
  const range = doc.bufferedPageRange();
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Writing below the bottom margin would otherwise start a new page.
    doc.page.margins.bottom = 0;
    if (lossy) {
      put(`${UNSUPPORTED_MARK} marks text in a script this PDF cannot display. The online report shows the original.`, MARGIN, H - 42, { size: 7, color: C.orange, width: inner, height: 9 });
    }
    put(`Confidential. AI-generated report. ID ${t(data.reportId)}`, MARGIN, H - 30, { size: 7, color: C.muted, width: inner - 60, height: 9 });
    put(`Page ${i + 1} of ${range.count}`, W - MARGIN - 60, H - 30, { size: 7, color: C.muted, width: 60, height: 9, align: "right" });
  }
}

type Put = (s: string, x: number, y: number, o?: {
  size?: number; bold?: boolean; color?: string; width?: number; height?: number; align?: "left" | "center" | "right";
}) => void;

function empty(put: Put, b: Box) {
  put(NOT_ENOUGH_DATA, b.x, b.y + b.h / 2 - 6, { size: 9, color: C.muted, width: b.w, align: "center" });
}

function lineChart(doc: Doc, put: Put, b: Box, series: ChartSeries, connectAll: boolean) {
  const { points, axis } = series;
  if (points.length < 2) return empty(put, b);
  const plot = { x: b.x + 20, y: b.y + 4, w: b.w - 28, h: b.h - 32 };
  const minX = axis === "minutes" ? 0 : 1;
  const maxX = Math.max(...points.map((p) => p.x));
  const px = (x: number) => plot.x + ((x - minX) / Math.max(maxX - minX, 1e-6)) * plot.w;
  const py = (v: number) => plot.y + (1 - v / 100) * plot.h;

  for (const v of [0, 25, 50, 75, 100]) {
    doc.lineWidth(0.5).moveTo(plot.x, py(v)).lineTo(plot.x + plot.w, py(v)).stroke(C.line);
    if (v % 50 === 0) put(String(v), b.x - 2, py(v) - 3, { size: 6, color: C.muted, width: 17, align: "right" });
  }
  // Question numbers are whole; times get five even labels.
  const ticks = axis === "question"
    ? Array.from({ length: maxX }, (_, i) => i + 1).filter((n) => n === maxX || (n - 1) % Math.ceil(maxX / 8) === 0)
    : [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxX);
  for (const v of ticks) {
    put(axis === "question" ? String(v) : formatClock(v * 60), px(v) - 15, plot.y + plot.h + 5, { size: 6, color: C.muted, width: 30, align: "center" });
  }
  put(axis === "question" ? "Question number" : "Time since start (min:sec)", plot.x, plot.y + plot.h + 15, { size: 6, color: C.muted, width: plot.w, align: "center" });

  doc.lineWidth(1.5);
  points.forEach((p, i) => {
    if (i > 0 && (connectAll || !p.gapBefore)) {
      doc.moveTo(px(points[i - 1].x), py(points[i - 1].y)).lineTo(px(p.x), py(p.y)).stroke(C.green);
    }
  });
  const label = points.length <= 10;
  for (const p of points) {
    doc.circle(px(p.x), py(p.y), label ? 2.5 : 1.5).fill(C.green);
    if (label) put(String(Math.round(p.y)), px(p.x) - 10, py(p.y) + (p.y > 88 ? 5 : -10), { size: 6, bold: true, width: 20, align: "center" });
  }
  doc.lineWidth(1);
}

function radarChart(doc: Doc, put: Put, b: Box, areas: Array<[string, number | null]>) {
  const axes = areas.filter((a): a is [string, number] => a[1] !== null);
  if (axes.length < 3) return empty(put, b);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2 + 2;
  const r = b.h / 2 - 16;
  const at = (i: number, v: number): [number, number] => {
    const a = -Math.PI / 2 + (i / axes.length) * Math.PI * 2;
    return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
  };
  const polygon = (value: (i: number) => number) => {
    axes.forEach((_, i) => (i === 0 ? doc.moveTo(...at(i, value(i))) : doc.lineTo(...at(i, value(i)))));
    doc.closePath();
  };
  doc.lineWidth(0.5);
  for (const ring of [0.25, 0.5, 0.75, 1]) { polygon(() => ring); doc.stroke(C.line); }
  axes.forEach((_, i) => doc.moveTo(cx, cy).lineTo(...at(i, 1)).stroke(C.line));
  doc.save().fillOpacity(0.18);
  polygon((i) => axes[i][1] / 100);
  doc.fill(C.green).restore();
  doc.lineWidth(1.5);
  polygon((i) => axes[i][1] / 100);
  doc.stroke(C.green).lineWidth(1);
  axes.forEach(([label], i) => {
    const [x, y] = at(i, 1);
    const side = Math.abs(x - cx) < 4 ? "center" : x > cx ? "left" : "right";
    const left = side === "center" ? x - 40 : side === "left" ? x + 5 : x - 85;
    put(label, left, side === "center" ? (y < cy ? y - 10 : y + 4) : y - 3, { size: 6.5, color: C.muted, width: 80, align: side });
  });
}

function barChart(doc: Doc, put: Put, b: Box, areas: Array<[string, number | null]>) {
  const step = b.h / areas.length;
  areas.forEach(([label, value], i) => {
    const y = b.y + i * step;
    put(label, b.x, y, { size: 7.5, color: C.muted, width: b.w * 0.6, height: 9 });
    put(value === null ? NOT_MEASURED : String(value), b.x + b.w * 0.5, y, {
      size: 7.5, bold: value !== null, color: value === null ? C.muted : C.text, width: b.w * 0.5, height: 9, align: "right",
    });
    doc.roundedRect(b.x, y + 11, b.w, 6, 3).fill(C.line);
    if (value) doc.roundedRect(b.x, y + 11, Math.max(6, (b.w * value) / 100), 6, 3).fill(C.green);
  });
}
