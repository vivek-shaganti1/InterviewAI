import { Resend } from 'resend';
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { EMAIL_FROM } from './config';

const apiKey = process.env.RESEND_API_KEY || '';
const resend = new Resend(apiKey);

type EmailType = 'invitation' | 'verification' | 'reminder' | 'completion' | 'notification' | 'interview_link' | 'organization_invite' | 'evaluation_report' | 'test';

async function sendBaseEmail({
    to,
    subject,
    html,
    text,
    type,
    organizationId,
    candidateId
}: {
    to: string;
    subject: string;
    html: string;
    text: string;
    type: EmailType;
    organizationId?: string;
    candidateId?: string;
}) {
    let logId: string | null = null;

    if (organizationId || candidateId) {
        try {
            const [insertedLog] = await db.insert(emailLogs).values({
                organizationId: organizationId || null,
                candidateId: candidateId || null,
                emailType: type,
                recipient: to,
                deliveryStatus: 'pending',
            }).returning({ id: emailLogs.id });
            logId = insertedLog.id;
        } catch (e) {
            console.error("[Email Error] Failed to insert initial email log:", e);
        }
    }

    if (!apiKey) {
        console.warn("[Email Warning] RESEND_API_KEY is not set. Email delivery skipped gracefully.");
        if (logId) {
            try {
                await db.update(emailLogs)
                  .set({ deliveryStatus: 'failed', metadata: { reason: "RESEND_API_KEY missing" } })
                  .where(eq(emailLogs.id, logId));
            } catch (e) {
                 console.error("[Email Error] Failed to update email log:", e);
            }
        }
        return { success: false, error: "API key missing" };
    }

    try {
        const data = await resend.emails.send({
            from: EMAIL_FROM,
            to,
            subject,
            html,
            text,
        });

        if (data.error) {
            console.error("[Email Error] Resend API error:", data.error);
            if (logId) {
                await db.update(emailLogs)
                  .set({ deliveryStatus: 'failed', metadata: { error: data.error } })
                  .where(eq(emailLogs.id, logId));
            }
            return { success: false, error: data.error };
        }

        if (logId && data.data?.id) {
            await db.update(emailLogs)
              .set({ deliveryStatus: 'sent', providerId: data.data.id })
              .where(eq(emailLogs.id, logId));
        }

        return { success: true, id: data.data?.id };
    } catch (e: any) {
        console.error("[Email Error] Dispatch failed:", e);
        if (logId) {
            try {
                await db.update(emailLogs)
                  .set({ deliveryStatus: 'failed', metadata: { error: e.message } })
                  .where(eq(emailLogs.id, logId));
            } catch (updateErr) {
                 console.error("[Email Error] Failed to update email log:", updateErr);
            }
        }
        return { success: false, error: e.message };
    }
}

// ---------------------------------------------------------------------------
// TEMPLATES AND SPECIFIC SENDERS
// ---------------------------------------------------------------------------

export async function sendOrganizationInviteEmail(to: string, role: string, orgName: string, inviteLink: string, organizationId: string) {
    const subject = `You have been invited to join ${orgName}`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px;">
            <h2 style="color: #ffffff; text-align: center;">Join ${orgName}</h2>
            <p>Hi,</p>
            <p>You have been invited to join the management team for <strong>${orgName}</strong> as a <strong>${role}</strong>.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${inviteLink}" style="display: inline-block; background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Accept Invitation</a>
            </div>
            <p style="font-size: 12px; color: #71717a;">If you did not expect this invitation, please ignore this email.</p>
        </div>
    `;
    const text = `Hi,\n\nYou have been invited to join the management team for ${orgName} as a ${role}.\n\nAccept your invitation here: ${inviteLink}\n\nIf you did not expect this invitation, please ignore this email.`;

    return sendBaseEmail({ to, subject, html, text, type: 'organization_invite', organizationId });
}

export async function sendInterviewLinkEmail(to: string, candidateName: string, orgName: string, roleAppliedFor: string, interviewLink: string, organizationId: string, candidateId?: string) {
    const subject = `Interview Invitation: ${roleAppliedFor} at ${orgName}`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 24px; font-weight: 900; letter-spacing: -0.05em; color: #00FF87; display: inline-flex; align-items: center; gap: 8px;">
                    <span style="background: #00FF87; color: #000; padding: 4px 8px; border-radius: 8px; font-size: 16px; font-weight: 900; margin-right: 6px;">AI</span>
                    INTERVIEW OS
                </div>
                <div style="height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent); margin-top: 20px;"></div>
            </div>

            <div style="space-y: 20px;">
                <h2 style="font-size: 20px; font-weight: 800; color: #ffffff; margin-top: 0; text-align: center;">Technical Interview Invitation</h2>
                <p style="font-size: 15px; line-height: 1.6; color: #a1a1aa; text-align: center;">
                    Hi <strong>${candidateName}</strong>, you have been invited by <strong>${orgName}</strong> to complete an automated technical assessment.
                </p>

                <div style="background-color: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 16px; padding: 20px; margin: 25px 0;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                            <td style="padding: 6px 0; font-size: 13px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Role Applied For</td>
                            <td style="padding: 6px 0; font-size: 15px; color: #ffffff; font-weight: 700; text-align: right;">${roleAppliedFor}</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; font-size: 13px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Orchestration Environment</td>
                            <td style="padding: 6px 0; font-size: 15px; color: #00FF87; font-weight: 700; text-align: right;">AI Virtual Room</td>
                        </tr>
                    </table>
                </div>

                <div style="font-size: 14px; line-height: 1.6; color: #a1a1aa; background-color: rgba(0, 255, 135, 0.03); border-left: 3px solid #00FF87; padding: 12px 16px; border-radius: 0 12px 12px 0; margin-bottom: 25px;">
                    <strong>Interview Format:</strong> This session consists of interactive AI-led behavioral questioning followed by a real-time coding round.
                </div>

                <div style="text-align: center; margin: 35px 0;">
                    <a href="${interviewLink}" style="display: inline-block; background-color: #00FF87; color: #000000; font-weight: 800; font-size: 15px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 0 20px rgba(0, 255, 135, 0.3); transition: all 0.3s ease;">
                        Enter Secure Interview Room
                    </a>
                </div>
            </div>
        </div>
    `;
    const text = `Hi ${candidateName},\n\nYou have been invited by ${orgName} to complete an automated technical assessment for the role of ${roleAppliedFor}.\n\nEnter Secure Interview Room: ${interviewLink}`;

    return sendBaseEmail({ to, subject, html, text, type: 'interview_link', organizationId, candidateId });
}

export async function sendEvaluationReportEmail(to: string, candidateName: string, orgName: string, reportLink: string, organizationId: string, candidateId?: string) {
    const subject = `Interview Report Available: ${candidateName}`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px;">
            <h2 style="color: #ffffff; text-align: center;">Evaluation Report Ready</h2>
            <p>Hi,</p>
            <p>The AI Interview for <strong>${candidateName}</strong> has concluded and the evaluation report is now ready for your review.</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${reportLink}" style="display: inline-block; background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">View Full Report</a>
            </div>
        </div>
    `;
    const text = `Hi,\n\nThe AI Interview for ${candidateName} has concluded and the evaluation report is now ready for your review.\n\nView Full Report: ${reportLink}`;

    return sendBaseEmail({ to, subject, html, text, type: 'evaluation_report', organizationId, candidateId });
}

export async function sendTestEmail(to: string) {
    const subject = `Test Email Integration`;
    const html = `<p>This is a test email sent from the newly configured InterviewAI Resend integration using the production domain.</p>`;
    const text = `This is a test email sent from the newly configured InterviewAI Resend integration using the production domain.`;

    return sendBaseEmail({ to, subject, html, text, type: 'test' });
}

export async function sendCandidateCompletionEmail(to: string, candidateName: string, orgName: string, organizationId?: string, candidateId?: string) {
    const subject = `Interview Completed - ${orgName}`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">Interview Completed</h2>
            <p>Hi ${candidateName},</p>
            <p>You have successfully completed your AI interview for <strong>${orgName}</strong>.</p>
            <p style="color: #00FF87;">Your results have been forwarded to the hiring team. They will be in touch with next steps.</p>
        </div>
    `;
    const text = `Hi ${candidateName},\n\nYou have successfully completed your AI interview for ${orgName}.\nYour results have been forwarded to the hiring team. They will be in touch with next steps.`;

    return sendBaseEmail({ to, subject, html, text, type: 'completion', organizationId, candidateId });
}

export async function sendWaitlistConfirmationEmail(to: string, count: number) {
    const subject = `You're on the waitlist! — AI Interview OS`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">You're on the list!</h2>
            <p>Hi,</p>
            <p>Thanks for joining the waitlist for InterviewAI. You are number <strong>#${count}</strong> in line.</p>
            <p>We're working hard to build the future of technical interviewing, and we'll let you know as soon as your account is ready.</p>
        </div>
    `;
    const text = `Hi,\n\nThanks for joining the waitlist for InterviewAI. You are number #${count} in line.\n\nWe're working hard to build the future of technical interviewing, and we'll let you know as soon as your account is ready.`;

    return sendBaseEmail({ to, subject, html, text, type: 'notification' });
}

export async function sendFounderNotificationEmail(to: string, email: string, count: number, source: string) {
    const subject = `New Lead Signed Up! 🚀`;
    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">New Lead!</h2>
            <p>A new user just joined the waitlist:</p>
            <ul>
                <li><strong>Email:</strong> ${email}</li>
                <li><strong>Source:</strong> ${source}</li>
                <li><strong>Total Signups:</strong> ${count}</li>
            </ul>
        </div>
    `;
    const text = `New Lead!\n\nEmail: ${email}\nSource: ${source}\nTotal Signups: ${count}`;

    return sendBaseEmail({ to, subject, html, text, type: 'notification' });
}

// Keep a generic fallback for simple internal emails
export async function sendEmail(args: { to: string, subject: string, html: string, text?: string, type?: EmailType, organizationId?: string, candidateId?: string }) {
    return sendBaseEmail({
        ...args,
        text: args.text || args.html.replace(/<[^>]*>?/gm, ''),
        type: args.type || 'notification'
    });
}
