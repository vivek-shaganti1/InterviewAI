interface ReminderProps {
  candidateName: string;
  orgName: string;
  roleTitle: string;
  inviteUrl: string;
  startTimeLabel: string;
}

export function buildReminderTemplate({ candidateName, orgName, roleTitle, inviteUrl, startTimeLabel }: ReminderProps) {
  return {
    subject: `Reminder: Upcoming Interview for ${roleTitle} at ${orgName}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-bottom: 24px;">Hello ${candidateName},</h2>
        <p style="color: #374151; font-size: 16px; line-height: 1.5;">
          This is a friendly reminder that your AI-powered interview for the role of <strong>${roleTitle}</strong> with <strong>${orgName}</strong> is approaching.
        </p>
        <div style="background-color: #f3f4f6; padding: 16px; border-radius: 8px; margin: 24px 0;">
          <p style="margin: 0; color: #4b5563;"><strong>Scheduled To Be Completed By:</strong> ${startTimeLabel}</p>
        </div>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${inviteUrl}" style="display: inline-block; padding: 14px 28px; background-color: #f59e0b; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">Start Interview Now</a>
        </div>
        <p style="color: #6b7280; font-size: 14px;">
          Best of luck! Ensure you have a stable internet connection and are in a quiet room.
        </p>
      </div>
    `
  };
}
