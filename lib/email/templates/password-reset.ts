interface PasswordResetProps {
  resetUrl: string;
}

export function buildPasswordResetTemplate({ resetUrl }: PasswordResetProps) {
  return {
    subject: `Password Reset Request - InterviewAI`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-bottom: 24px;">Password Reset Request</h2>
        <p style="color: #374151; font-size: 16px; line-height: 1.5;">
          We received a request to reset the password for your InterviewAI account. Click the button below to choose a new password.
        </p>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${resetUrl}" style="display: inline-block; padding: 14px 28px; background-color: #ef4444; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Reset Password</a>
        </div>
        <p style="color: #6b7280; font-size: 14px;">
          If you didn't request this email, no changes have been made to your account and you can safely ignore it.
        </p>
      </div>
    `
  };
}
