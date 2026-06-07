import fs from "fs";
import path from "path";
import { ReportData } from "../schemas/report.schema";
import { generateAnalyticsTikz } from "./chart-generator";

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

export function generateLatexString(data: ReportData): string {
  const templatePath = path.join(process.cwd(), "lib", "reporting", "templates", "executive-report.tex");
  let template = fs.readFileSync(templatePath, "utf-8");

  // Format list strings
  const strengthsList = data.recommendation.strengths.map(s => `\\item ${escapeLatex(s)}`).join("\n");
  const improvementsList = data.recommendation.improvements.map(s => `\\item ${escapeLatex(s)}`).join("\n");

  const replacements: Record<string, string> = {
    "{{CANDIDATE_NAME}}": escapeLatex(data.candidate.name),
    "{{CANDIDATE_INITIALS}}": escapeLatex(data.candidate.name.substring(0, 2).toUpperCase()),
    "{{CANDIDATE_ROLE}}": escapeLatex(data.candidate.role),
    "{{CANDIDATE_EMAIL}}": escapeLatex(data.candidate.email),
    "{{CANDIDATE_PHONE}}": escapeLatex(data.candidate.phone),
    "{{CANDIDATE_LOCATION}}": escapeLatex(data.candidate.location),
    "{{CANDIDATE_SUMMARY}}": escapeLatex(data.candidate.summary),

    "{{INTERVIEW_TYPE}}": escapeLatex(data.interview.type),
    "{{INTERVIEW_MODE}}": escapeLatex(data.interview.mode),
    "{{INTERVIEW_DATE}}": escapeLatex(data.interview.date),
    "{{INTERVIEW_DURATION}}": data.interview.durationMins.toString(),
    "{{INTERVIEW_ID}}": escapeLatex(data.interview.id),

    "{{GLOBAL_RANK}}": data.candidate.globalRank.toString(),
    "{{PERCENTILE}}": data.candidate.percentile.toString(),

    "{{OVERALL_SCORE}}": data.overallScore.toString(),
    "{{OVERALL_SCORE_DASH}}": ((data.overallScore / 100) * 9.42).toFixed(2), // 2*pi*r where r=1.5
    "{{OVERALL_SCORE_GAP}}": (9.42 - (data.overallScore / 100) * 9.42).toFixed(2),
    "{{OVERALL_LABEL}}": escapeLatex(data.overallLabel),
    "{{OVERALL_EXPLANATION}}": escapeLatex(data.overallExplanation),

    "{{EVAL_CODING}}": data.evaluation.codingProficiency.toString(),
    "{{EVAL_PS}}": data.evaluation.problemSolving.toString(),
    "{{EVAL_SD}}": data.evaluation.systemDesign.toString(),
    "{{EVAL_COMM}}": data.evaluation.communication.toString(),
    "{{EVAL_AUTH}}": data.evaluation.authenticityScore.toString(),

    "{{TEL_ATTENTION}}": data.telemetry.attentionStability.toString(),
    "{{TEL_EYE}}": data.telemetry.eyeContact.toString(),
    "{{TEL_SPEECH}}": data.telemetry.speechClarity.toString(),
    "{{TEL_TYPING}}": data.telemetry.typingConsistency.toString(),
    "{{TEL_INTEGRITY}}": data.telemetry.overallIntegrity.toString(),
    "{{TEL_VERDICT}}": escapeLatex(data.telemetry.suspiciousVerdict),
    "{{TEL_EXPLANATION}}": escapeLatex(data.telemetry.suspiciousExplanation),

    "{{STRENGTHS_LIST}}": strengthsList,
    "{{IMPROVEMENTS_LIST}}": improvementsList,

    "{{REC_DECISION}}": escapeLatex(data.recommendation.decision),
    "{{REC_EXPLANATION}}": escapeLatex(data.recommendation.explanation),
    "{{REC_FIT}}": escapeLatex(data.recommendation.fitForRole),
    "{{REC_PRIORITY}}": data.recommendation.hiringPriority.toString(),

    "{{AGENT_TECH_VERDICT}}": escapeLatex(data.agents?.techVerdict || "Strong DSA grasp, efficient solutions"),
    "{{AGENT_TECH_CONF}}": (data.agents?.techConf || 92).toString(),
    "{{AGENT_BEHAVIOR_VERDICT}}": escapeLatex(data.agents?.behavioralVerdict || "Communicates clearly but lacks structure"),
    "{{AGENT_BEHAVIOR_CONF}}": (data.agents?.behavioralConf || 85).toString(),
    "{{AGENT_AUTH_VERDICT}}": escapeLatex(data.agents?.authVerdict || "Answers appear genuine, no LLM usage"),
    "{{AGENT_AUTH_CONF}}": (data.agents?.authConf || 96).toString(),
    "{{AGENT_TELEMETRY_VERDICT}}": escapeLatex(data.agents?.telemetryVerdict || "High focus, normal eye contact"),
    "{{AGENT_TELEMETRY_CONF}}": (data.agents?.telemetryConf || 98).toString(),
    "{{AGENT_RECRUITER_VERDICT}}": escapeLatex(data.agents?.recruiterVerdict || "Hire for mid-level, requires senior oversight"),
    "{{AGENT_RECRUITER_CONF}}": (data.agents?.recruiterConf || 88).toString(),

    "{{GENERATED_ON}}": escapeLatex(data.generatedOn),
    "{{REPORT_ID}}": escapeLatex(data.reportId),
    "{{VERIFICATION_URL}}": escapeLatex(`https://interviewai.demo/verify/${data.reportId}`),

    "{{ANALYTICS_TIKZ}}": generateAnalyticsTikz(data),
  };

  for (const [key, value] of Object.entries(replacements)) {
    template = template.replace(new RegExp(key, "g"), value);
  }

  return template;
}
