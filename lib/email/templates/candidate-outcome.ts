/**
 * Neutral candidate outcome email, sent only when a recruiter ticks "notify
 * candidate" on an Advance or Reject decision.
 *
 * It must never contain scores, the AI recommendation, AI reasoning or the
 * recruiter's written reason. The only inputs are names, so there is nothing
 * else it could leak.
 */

export type CandidateOutcome = "advance" | "reject";

interface CandidateOutcomeProps {
  outcome: CandidateOutcome;
  candidateName: string;
  orgName: string;
  roleTitle: string;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const COPY: Record<CandidateOutcome, { subject: (role: string, org: string) => string; paragraphs: (role: string, org: string) => string[] }> = {
  advance: {
    subject: (role, org) => `Next steps for ${role} at ${org}`,
    paragraphs: (role, org) => [
      `Thank you for taking the time to interview for the ${role} position at ${org}.`,
      `We are pleased to let you know that the hiring team would like to move forward with the next step of the process. A member of the team will contact you directly with the details.`,
      `Thank you again for your interest in ${org}.`,
    ],
  },
  reject: {
    subject: (role, org) => `Your application for ${role} at ${org}`,
    paragraphs: (role, org) => [
      `Thank you for taking the time to interview for the ${role} position at ${org}.`,
      `After careful consideration, the team has decided not to move forward with your application at this time.`,
      `We appreciate your interest in ${org} and wish you every success in your search.`,
    ],
  },
};

export function buildCandidateOutcomeTemplate({ outcome, candidateName, orgName, roleTitle }: CandidateOutcomeProps) {
  const name = candidateName.trim() || "there";
  const role = roleTitle.trim() || "open";
  const org = orgName.trim() || "the hiring team";
  const copy = COPY[outcome];
  const subject = copy.subject(role, org);
  const paragraphs = copy.paragraphs(role, org);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <p style="color: #111827; font-size: 16px; line-height: 1.6; margin-top: 0;">Hi ${escapeHtml(name)},</p>
      ${paragraphs.map((p) => `<p style="color: #374151; font-size: 15px; line-height: 1.6;">${escapeHtml(p)}</p>`).join("\n      ")}
      <p style="color: #374151; font-size: 15px; line-height: 1.6; margin-bottom: 0;">Kind regards,<br/>The ${escapeHtml(org)} hiring team</p>
    </div>
  `;
  const text = `Hi ${name},\n\n${paragraphs.join("\n\n")}\n\nKind regards,\nThe ${org} hiring team`;

  return { subject, html, text };
}
