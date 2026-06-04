interface VerificationProps {
  verifyUrl: string;
}

export function buildVerificationTemplate({ verifyUrl }: VerificationProps) {
  return {
    subject: `Verify your InterviewAI Account`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-bottom: 24px;">Welcome to InterviewAI</h2>
        <p style="color: #374151; font-size: 16px; line-height: 1.5;">
          Thank you for signing up. Please verify your email address to activate your account and access your dashboard.
        </p>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${verifyUrl}" style="display: inline-block; padding: 14px 28px; background-color: #3b82f6; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Verify Email</a>
        </div>
        <p style="color: #6b7280; font-size: 14px;">
          If you didn't request this email, you can safely ignore it.
        </p>
      </div>
    `
  };
}
