import fs from "fs";
import path from "path";
import { ReportData } from "../schemas/report.schema";

function escapeLatex(str: string): string {
  if (!str) return "";
  return str
    .replace(/\\/g, "\\textbackslash ")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/~/g, "\\textasciitilde ")
    .replace(/\^/g, "\\textasciicircum ");
}

export function generateLatexString(data: ReportData, companyName?: string): string {
  const templatePath = path.join(process.cwd(), "reports", "templates", "interview_report.tex");
  let template = fs.readFileSync(templatePath, "utf-8");

  // Format list strings
  const strengthsList = data.recommendation.strengths.map(s => `\\item ${escapeLatex(s)}`).join("\n");
  const improvementsList = data.recommendation.improvements.map(s => `\\item ${escapeLatex(s)}`).join("\n");

  // Radial progress calculations (2*pi*r where r=1.1)
  const scoreFraction = Math.max(0, Math.min(100, data.overallScore)) / 100;
  const overallScoreDash = (scoreFraction * 6.91).toFixed(2);
  const overallScoreGap = (6.91 - (scoreFraction * 6.91)).toFixed(2);

  const resolvedCompany = companyName || "Launch Validate Corp";

  const replacements: Record<string, string> = {
    // New placeholders requested in REDESIGN spec
    "{{REPORT_ID}}": escapeLatex(data.reportId),
    "{{CANDIDATE_NAME}}": escapeLatex(data.candidate.name),
    "{{EMAIL}}": escapeLatex(data.candidate.email),
    "{{ROLE}}": escapeLatex(data.candidate.role),
    "{{COMPANY_NAME}}": escapeLatex(resolvedCompany),
    "{{INTERVIEW_DATE}}": escapeLatex(data.interview.date),
    "{{OVERALL_SCORE}}": data.overallScore.toString(),
    "{{TECHNICAL_SCORE}}": data.evaluation.codingProficiency.toString(),
    "{{COMMUNICATION_SCORE}}": data.evaluation.communication.toString(),
    "{{PROBLEM_SOLVING_SCORE}}": data.evaluation.problemSolving.toString(),
    "{{SYSTEM_DESIGN_SCORE}}": data.evaluation.systemDesign.toString(),
    "{{AUTHENTICITY_SCORE}}": data.evaluation.authenticityScore.toString(),
    "{{INTEGRITY_SCORE}}": data.telemetry.overallIntegrity.toString(),
    "{{RISK_SCORE}}": (100 - data.telemetry.overallIntegrity).toString(),
    "{{RECOMMENDATION}}": escapeLatex(data.recommendation.decision),
    "{{SUMMARY}}": escapeLatex(data.candidate.summary),
    "{{STRENGTHS}}": strengthsList,
    "{{IMPROVEMENTS}}": improvementsList,
    "{{FINAL_DECISION}}": escapeLatex(data.recommendation.decision),
    "{{QUESTION_COUNT}}": data.interview.totalQuestions.toString(),
    "{{DURATION}}": data.interview.durationMins.toString(),
    "{{GLOBAL_RANK}}": data.candidate.globalRank.toString(),
    "{{PERCENTILE}}": data.candidate.percentile.toString(),

    // Backwards compatibility with standard placeholders
    "{{CANDIDATE_INITIALS}}": escapeLatex(data.candidate.name.substring(0, 2).toUpperCase()),
    "{{CANDIDATE_ROLE}}": escapeLatex(data.candidate.role),
    "{{CANDIDATE_EMAIL}}": escapeLatex(data.candidate.email),
    "{{CANDIDATE_PHONE}}": escapeLatex(data.candidate.phone),
    "{{CANDIDATE_LOCATION}}": escapeLatex(data.candidate.location),
    "{{CANDIDATE_SUMMARY}}": escapeLatex(data.candidate.summary),

    "{{INTERVIEW_TYPE}}": escapeLatex(data.interview.type),
    "{{INTERVIEW_MODE}}": escapeLatex(data.interview.mode),
    "{{INTERVIEW_DURATION}}": data.interview.durationMins.toString(),
    "{{INTERVIEW_ID}}": escapeLatex(data.interview.id),

    "{{OVERALL_SCORE_DASH}}": overallScoreDash,
    "{{OVERALL_SCORE_GAP}}": overallScoreGap,
    "{{OVERALL_LABEL}}": escapeLatex(data.overallLabel),
    "{{OVERALL_EXPLANATION}}": escapeLatex(data.overallExplanation),

    "{{EVAL_CODING}}": data.evaluation.codingProficiency.toString(),
    "{{EVAL_PS}}": data.evaluation.problemSolving.toString(),
    "{{EVAL_SD}}": data.evaluation.systemDesign.toString(),
    "{{EVAL_COMM}}": data.evaluation.communication.toString(),
    "{{EVAL_CS}}": data.evaluation.confidenceStability.toString(),
    "{{EVAL_AUTH}}": data.evaluation.authenticityScore.toString(),

    "{{TEL_ATTENTION}}": data.telemetry.attentionStability.toString(),
    "{{TEL_EYE}}": data.telemetry.eyeContact.toString(),
    "{{TEL_SPEECH}}": data.telemetry.speechClarity.toString(),
    "{{TEL_TYPING}}": data.telemetry.typingConsistency.toString(),
    "{{TEL_ENV}}": data.telemetry.environmentalStability.toString(),
    "{{TEL_INTEGRITY}}": data.telemetry.overallIntegrity.toString(),
    "{{TEL_VERDICT}}": escapeLatex(data.telemetry.suspiciousVerdict),
    "{{TEL_EXPLANATION}}": escapeLatex(data.telemetry.suspiciousExplanation),

    "{{STRENGTHS_LIST}}": strengthsList,
    "{{IMPROVEMENTS_LIST}}": improvementsList,

    "{{REC_DECISION}}": escapeLatex(data.recommendation.decision),
    "{{REC_EXPLANATION}}": escapeLatex(data.recommendation.explanation),
    "{{REC_FIT}}": escapeLatex(data.recommendation.fitForRole),
    "{{REC_PRIORITY}}": data.recommendation.hiringPriority.toString(),

    "{{QUESTIONS_TOTAL}}": data.interview.totalQuestions.toString(),
    "{{QUESTIONS_CODING}}": data.interview.codingQuestions.toString(),
    "{{QUESTIONS_SD}}": data.interview.systemDesignQuestions.toString(),
    "{{QUESTIONS_BEHAVIORAL}}": data.interview.behavioralQuestions.toString(),
    "{{QUESTIONS_CORRECT}}": data.interview.correctSolutions.toString(),
    "{{INTERVIEW_COMPLETION_RATE}}": data.interview.completionRate.toString(),

    "{{GENERATED_ON}}": escapeLatex(data.generatedOn),
    "{{VERIFICATION_URL}}": escapeLatex(`https://interviewai.qzz.io/verify/${data.reportId}`),
  };

  for (const [key, value] of Object.entries(replacements)) {
    template = template.replace(new RegExp(key, "g"), value);
  }

  return template;
}
