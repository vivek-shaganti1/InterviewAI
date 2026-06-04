import { Resend } from 'resend';
import { validateEmailEnv } from './validators/env';
import { buildInvitationTemplate } from './templates/invitation';
import { buildVerificationTemplate } from './templates/verification';
import { buildPasswordResetTemplate } from './templates/password-reset';
import { buildReminderTemplate } from './templates/reminder';
import { buildCompletionTemplate } from './templates/completion';

const FROM_EMAIL = 'InterviewAI <no-reply@interviewai.com>';

interface EmailResponse {
  mode: "mock" | "production";
  delivered: boolean;
  error?: string;
  data?: any;
}

class EmailServiceClass {
  private resend: Resend | null = null;
  private isMockMode: boolean = true;

  constructor() {
    const env = validateEmailEnv();
    if (env.hasKey && env.apiKey) {
      this.resend = new Resend(env.apiKey);
      this.isMockMode = false;
    }
  }

  private async sendEmail(to: string, subject: string, html: string): Promise<EmailResponse> {
    if (this.isMockMode || !this.resend) {
      console.log(`\n[MOCK EMAIL SENT]`);
      console.log(`To: ${to}`);
      console.log(`Subject: ${subject}`);
      console.log(`HTML Payload length: ${html.length} chars\n`);
      return { mode: "mock", delivered: false };
    }

    try {
      const { data, error } = await this.resend.emails.send({
        from: FROM_EMAIL,
        to: [to],
        subject,
        html,
      });

      if (error) {
        throw error;
      }

      return { mode: "production", delivered: true, data };
    } catch (e: any) {
      console.error("[EmailService] Delivery failed:", e);
      return { mode: "production", delivered: false, error: e.message };
    }
  }

  async sendInvitation(email: string, props: Parameters<typeof buildInvitationTemplate>[0]) {
    const { subject, html } = buildInvitationTemplate(props);
    return this.sendEmail(email, subject, html);
  }

  async sendVerification(email: string, props: Parameters<typeof buildVerificationTemplate>[0]) {
    const { subject, html } = buildVerificationTemplate(props);
    return this.sendEmail(email, subject, html);
  }

  async sendPasswordReset(email: string, props: Parameters<typeof buildPasswordResetTemplate>[0]) {
    const { subject, html } = buildPasswordResetTemplate(props);
    return this.sendEmail(email, subject, html);
  }

  async sendReminder(email: string, props: Parameters<typeof buildReminderTemplate>[0]) {
    const { subject, html } = buildReminderTemplate(props);
    return this.sendEmail(email, subject, html);
  }

  async sendCompletion(email: string, props: Parameters<typeof buildCompletionTemplate>[0]) {
    const { subject, html } = buildCompletionTemplate(props);
    return this.sendEmail(email, subject, html);
  }

  // Diagnostic method
  getStatus() {
    return {
      provider: "resend",
      environmentStatus: this.isMockMode ? "missing_key" : "configured",
      mode: this.isMockMode ? "mock" : "production",
    };
  }
}

export const EmailService = new EmailServiceClass();
