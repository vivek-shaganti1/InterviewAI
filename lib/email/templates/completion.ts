interface CompletionProps {
  candidateName: string;
  orgName: string;
  roleTitle: string;
}

export function buildCompletionTemplate({ candidateName, orgName, roleTitle }: CompletionProps) {
  return {
    subject: `Interview Completed: ${roleTitle}`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="color: #111827; margin-bottom: 24px;">Congratulations ${candidateName}!</h2>
        <p style="color: #374151; font-size: 16px; line-height: 1.5;">
          You have successfully completed your AI interview for the <strong>${roleTitle}</strong> position at <strong>${orgName}</strong>.
        </p>
        <p style="color: #4b5563; font-size: 16px; line-height: 1.5;">
          Your responses and code submissions have been securely saved and submitted to the recruiting team for review. 
          The team will reach out to you with the next steps.
        </p>
        <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 32px 0;" />
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
          Thank you for using InterviewAI Enterprise
        </p>
      </div>
    `
  };
}
