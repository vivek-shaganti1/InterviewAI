interface InvitationProps {
  candidateName: string;
  orgName: string;
  roleTitle: string;
  inviteUrl: string;
  expiryHours?: number;
}

export function buildInvitationTemplate({ candidateName, orgName, roleTitle, inviteUrl, expiryHours = 48 }: InvitationProps) {
  return {
    subject: `Interview Invitation: ${roleTitle} at ${orgName}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-bottom: 24px;">Hello ${candidateName},</h2>
        <p style="color: #374151; font-size: 16px; line-height: 1.5;">
          <strong>${orgName}</strong> has invited you to complete an AI-powered interview for the role of <strong>${roleTitle}</strong>.
        </p>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${inviteUrl}" style="display: inline-block; padding: 14px 28px; background-color: #10b981; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Start Interview</a>
        </div>
        <p style="color: #6b7280; font-size: 14px;">
          This secure link will expire in ${expiryHours} hours. Please ensure you are in a quiet environment with a working microphone and camera before starting.
        </p>
        <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
          Powered by InterviewAI Enterprise
        </p>
      </div>
    `
  };
}
