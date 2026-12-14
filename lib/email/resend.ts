import { Resend } from 'resend';
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { EMAIL_FROM } from './config';

// Organization, candidate and role names are user-supplied. Escape them before
// they go into email HTML, and keep them from breaking the From header.
function esc(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function displayName(value: unknown): string {
    return String(value ?? "").replace(/[\r\n<>"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "InterviewAI";
}
import type { EmailDeliveryStatus } from './delivery-status';

const apiKey = process.env.RESEND_API_KEY || 're_mock_api_key_placeholder';
const resend = new Resend(apiKey);

type EmailType = 'invitation' | 'verification' | 'reminder' | 'completion' | 'notification' | 'interview_link' | 'organization_invite' | 'evaluation_report' | 'test';

async function sendBaseEmail({
    to,
    subject,
    html,
    text,
    type,
    organizationId,
    candidateId,
    replyTo,
    from,
    invitationId,
    roomId
}: {
    to: string;
    subject: string;
    html: string;
    text: string;
    type: EmailType;
    organizationId?: string;
    candidateId?: string;
    replyTo?: string;
    from?: string;
    invitationId?: string;
    roomId?: string;
}) {
    let logId: string | null = null;

    if (organizationId || candidateId || invitationId) {
        try {
            const [insertedLog] = await db.insert(emailLogs).values({
                organizationId: organizationId || null,
                candidateId: candidateId || null,
                emailType: type,
                recipient: to.trim().toLowerCase(),
                deliveryStatus: 'pending',
                metadata: {
                    invitationId: invitationId || null,
                    roomId: roomId || null
                }
            }).returning({ id: emailLogs.id });
            logId = insertedLog.id;
        } catch (e) {
            console.error("[Email Error] Failed to insert initial email log:", e);
        }
    }

    if (!process.env.RESEND_API_KEY) {
        console.error("[Email Error] RESEND_API_KEY is not set. Email was NOT dispatched.");
        if (logId) {
            try {
                await db.update(emailLogs)
                  .set({ deliveryStatus: 'failed', metadata: { reason: "RESEND_API_KEY missing", invitationId: invitationId || null, roomId: roomId || null } })
                  .where(eq(emailLogs.id, logId));
            } catch (e) {
                 console.error("[Email Error] Failed to update email log:", e);
            }
        }
        // The log says 'failed' and nothing was sent, so the caller must not be
        // told the invitation went out — the UI reported "Invitation sent!" for
        // mail that never left the process.
        return { success: false, error: 'RESEND_API_KEY not configured', emailId: null };
    }

    try {
        // Construct tracking metadata tags for Resend Webhook callback
        const tags = [
            { name: "organizationId", value: organizationId || "" },
            { name: "roomId", value: roomId || "" },
            { name: "candidateId", value: candidateId || "" },
            { name: "emailLogId", value: logId || "" },
            { name: "invitationId", value: invitationId || "" }
        ].filter(t => t.value !== "");

        // Gmail and Yahoo bulk-sender rules expect an unsubscribe affordance on
        // anything that is not strictly transactional. Reminders and general
        // notifications qualify; invitations, verifications, password resets and
        // report deliveries are user-initiated and must NOT carry one, or the
        // recipient can opt out of mail they actually requested.
        const OPT_OUT_TYPES: EmailType[] = ['reminder', 'notification'];
        const unsubscribeAddress = process.env.EMAIL_UNSUBSCRIBE_ADDRESS || 'unsubscribe@interviewai.qzz.io';
        const headers = OPT_OUT_TYPES.includes(type)
            ? {
                'List-Unsubscribe': `<mailto:${unsubscribeAddress}?subject=unsubscribe>`,
                'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
            }
            : undefined;

        const data = await resend.emails.send({
            from: from || EMAIL_FROM,
            to,
            subject,
            html,
            text,
            replyTo: replyTo || 'hiring@interviewai.qzz.io',
            ...(headers ? { headers } : {}),
            tags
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
            // 'sent' = accepted by the provider. The Resend webhook advances this
            // to 'delivered'/'opened'/'clicked'/'bounced'. Readers must classify
            // via lib/email/delivery-status rather than comparing raw strings.
            const acceptedStatus: EmailDeliveryStatus = 'sent';
            await db.update(emailLogs)
              .set({ deliveryStatus: acceptedStatus, providerId: data.data.id })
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

function wrapInShell(title: string, bodyContent: string) {
    const logoUrl = "https://interviewai.qzz.io/brand/logo.png";
    return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${title}</title>
            <style>
                body { margin: 0; padding: 0; background-color: #05070f; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
                table, td { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
                img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
                p { display: block; margin: 13px 0; }
                a { color: #00FF87; text-decoration: none; }
                @media only screen and (max-width: 600px) {
                    .email-container { width: 100% !important; border-radius: 0 !important; border-left: none !important; border-right: none !important; }
                    .email-padding { padding: 24px !important; }
                }
            </style>
            <!--[if mso]>
            <xml>
              <o:OfficeDocumentSettings>
                <o:AllowPNG/>
                <o:PixelsPerInch>96</o:PixelsPerInch>
              </o:OfficeDocumentSettings>
            </xml>
            <![endif]-->
        </head>
        <body style="margin: 0; padding: 40px 0; width: 100% !important; background-color: #05070f;">
            <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" class="email-container" style="max-width: 600px; margin: 0 auto; background-color: #0b0f19; border: 1px solid rgba(255,255,255,0.06); border-radius: 24px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.45);">
                <!-- Header -->
                <tr>
                    <td align="center" class="email-padding" style="padding: 40px 40px 20px 40px; border-bottom: 1px solid rgba(255,255,255,0.04); background-color: rgba(255,255,255,0.01);">
                        <table border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                                <td align="center" style="padding-bottom: 12px;">
                                    <img src="${logoUrl}" alt="InterviewAI Logo" width="48" height="48" border="0" style="display: block; border: 0; outline: none; text-decoration: none; width: 48px; height: 48px; border-radius: 12px;" />
                                </td>
                            </tr>
                            <tr>
                                <td align="center">
                                    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; font-weight: 800; letter-spacing: 0.15em; color: #00FF87; text-transform: uppercase;">
                                        InterviewAI OS
                                    </div>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Body -->
                <tr>
                    <td class="email-padding" style="padding: 40px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                        ${bodyContent}
                    </td>
                </tr>
                <!-- Footer -->
                <tr>
                    <td align="center" class="email-padding" style="padding: 30px 40px; border-top: 1px solid rgba(255,255,255,0.04); background-color: rgba(0,0,0,0.15);">
                        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; color: #515d6c; margin: 0; line-height: 1.6;">
                            This is an automated operational transmission from <strong>InterviewAI OS</strong>.<br/>
                            Empowering technical hiring with secure, state-of-the-art assessments.
                        </p>
                        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; color: #3b4554; margin-top: 10px; margin-bottom: 0;">
                            © 2026 InterviewAI Inc. All rights reserved. • <a href="https://interviewai.qzz.io" style="color: #00FF87; text-decoration: none;">Platform Link</a>
                        </p>
                    </td>
                </tr>
            </table>
        </body>
        </html>
    `;
}

export async function sendOrganizationInviteEmail(to: string, role: string, orgName: string, inviteLink: string, organizationId: string, replyTo?: string) {
    const subject = `You have been invited to join ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Team Invitation</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            You have been invited to join the management workspace for <strong>${esc(orgName)}</strong> on the InterviewAI platform.
        </p>
        
        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; background-color: rgba(255,255,255,0.01);">
            <tr>
                <td style="padding: 16px 20px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px;">Assigned Role</td>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px; text-align: right;">Workspace</td>
                        </tr>
                        <tr>
                            <td style="font-size: 16px; color: #ffffff; font-weight: 700;">${role.charAt(0).toUpperCase() + role.slice(1)}</td>
                            <td style="font-size: 16px; color: #00FF87; font-weight: 700; text-align: right;">${esc(orgName)}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px;">
                    <a href="${inviteLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 800; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Accept Invitation
                    </a>
                </td>
            </tr>
        </table>
        
        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            This invitation link is intended strictly for your account email. If you did not request this, please disregard this email.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nYou have been invited to join the management workspace for ${orgName} as a ${role}.\n\nAccept your invitation here: ${inviteLink}\n\nIf you did not expect this invitation, please ignore this email.`;

    const from = `${displayName(orgName)} via InterviewAI <noreply@interviewai.qzz.io>`;
    return sendBaseEmail({ to, subject, html, text, type: 'organization_invite', organizationId, replyTo, from });
}

export async function sendInterviewLinkEmail(
    to: string,
    candidateName: string,
    orgName: string,
    roleAppliedFor: string,
    interviewLink: string,
    organizationId: string,
    candidateId?: string,
    replyTo?: string,
    invitationId?: string,
    roomId?: string
) {
    const subject = `Technical Assessment: ${roleAppliedFor} at ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Technical Assessment</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Hi <strong>${esc(candidateName)}</strong>, you have been invited to complete a technical assessment for the following position:
        </p>

        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; background-color: rgba(255,255,255,0.01);">
            <tr>
                <td style="padding: 16px 20px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px;">Target Position</td>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px; text-align: right;">Hiring Company</td>
                        </tr>
                        <tr>
                            <td style="font-size: 16px; color: #ffffff; font-weight: 700;">${esc(roleAppliedFor)}</td>
                            <td style="font-size: 16px; color: #00FF87; font-weight: 700; text-align: right;">${esc(orgName)}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <div style="font-size: 13px; line-height: 1.6; color: #8f9cae; background-color: rgba(255, 255, 255, 0.02); border-left: 3px solid #00FF87; padding: 14px 18px; border-radius: 0 12px 12px 0; margin-bottom: 30px;">
            <strong>Assessment Format:</strong> The session includes interactive coding exercises and technical questions designed to evaluate engineering skills in a realistic development environment.
        </div>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px;">
                    <a href="${interviewLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 800; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Start Technical Assessment
                    </a>
                </td>
            </tr>
        </table>

        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            Please ensure you have a stable internet connection and are in a quiet environment before starting.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi ${candidateName},\n\nYou have been invited by the hiring team at ${orgName} to complete a technical assessment for the role of ${roleAppliedFor}.\n\nAccess your assessment: ${interviewLink}\n\nBest regards,\n${orgName} Hiring Team`;

    const from = `${displayName(orgName)} via InterviewAI <noreply@interviewai.qzz.io>`;
    return sendBaseEmail({ to, subject, html, text, type: 'interview_link', organizationId, candidateId, replyTo, from, invitationId, roomId });
}

export async function sendEvaluationReportEmail(to: string, candidateName: string, orgName: string, reportLink: string, organizationId: string, candidateId?: string, replyTo?: string) {
    const subject = `Interview Evaluation Completed: ${candidateName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Interview Evaluation Complete</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            The technical assessment for candidate <strong>${esc(candidateName)}</strong> is complete and the evaluation summary is now available.
        </p>

        <!-- Candidate Score Summary Card -->
        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; background-color: rgba(255,255,255,0.015); overflow: hidden;">
            <tr>
                <td style="padding: 20px; border-bottom: 1px solid rgba(255,255,255,0.04); background-color: rgba(0,0,0,0.15);">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td>
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Assessed Profile</div>
                                <div style="font-size: 18px; color: #ffffff; font-weight: 800; margin-top: 2px;">${esc(candidateName)}</div>
                            </td>
                            <td align="right">
                                <span style="background-color: rgba(0, 255, 136, 0.1); border: 1px solid rgba(0, 255, 136, 0.2); color: #00FF87; padding: 6px 12px; border-radius: 8px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;">
                                    Evaluation Ready
                                </span>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
            <tr>
                <td style="padding: 20px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="width: 50%; padding-bottom: 16px; padding-right: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Technical Execution</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">Code Submission Scored</div>
                            </td>
                            <td style="width: 50%; padding-bottom: 16px; padding-left: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">System Design</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">Architecture Analysis</div>
                            </td>
                        </tr>
                        <tr>
                            <td style="width: 50%; padding-right: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Communication</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">Logic & Reasoning Review</div>
                            </td>
                            <td style="width: 50%; padding-left: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Security & Integrity</div>
                                <div style="font-size: 14px; color: #00FF87; font-weight: 700; margin-top: 2px;">Assessment Logged</div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px;">
                    <a href="${reportLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 800; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Review Assessment Results
                    </a>
                </td>
            </tr>
        </table>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nThe technical assessment for ${candidateName} is completed. The evaluation report is ready for your review.\n\nView Results: ${reportLink}`;

    const from = `Hiring Team via InterviewAI <noreply@interviewai.qzz.io>`;
    return sendBaseEmail({ to, subject, html, text, type: 'evaluation_report', organizationId, candidateId, replyTo, from });
}

export async function sendTestEmail(to: string) {
    const subject = `Test Email Integration`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Integration Active</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            This is a test email confirming the InterviewAI Resend integration is active and operating.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `This is a test email sent from the newly configured InterviewAI Resend integration using the production domain.`;

    return sendBaseEmail({ to, subject, html, text, type: 'test' });
}

export async function sendCandidateCompletionEmail(to: string, candidateName: string, orgName: string, organizationId?: string, candidateId?: string, replyTo?: string) {
    const subject = `Assessment Completed — ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Assessment Submitted</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Hi <strong>${esc(candidateName)}</strong>, thank you for completing your technical assessment. Your responses have been saved securely.
        </p>

        <div style="background-color: rgba(255, 255, 255, 0.01); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 16px; padding: 24px; margin-bottom: 30px; text-align: center;">
            <p style="color: #00FF87; font-size: 16px; font-weight: 700; margin-top: 0; margin-bottom: 8px;">Submission Received</p>
            <p style="color: #8f9cae; font-size: 13px; line-height: 1.5; margin: 0;">
                Your coding solutions and interview logs have been successfully submitted. The hiring team at <strong>${esc(orgName)}</strong> has been notified and will contact you directly with next steps.
            </p>
        </div>

        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            Thank you for using the InterviewAI OS to showcase your technical skills.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi ${candidateName},\n\nYou have successfully completed the technical assessment for ${orgName}.\nYour results have been forwarded to the hiring team. They will contact you directly with next steps.`;

    const from = `${displayName(orgName)} via InterviewAI <noreply@interviewai.qzz.io>`;
    return sendBaseEmail({ to, subject, html, text, type: 'completion', organizationId, candidateId, replyTo, from });
}

export async function sendWaitlistConfirmationEmail(to: string, count: number) {
    const subject = `Waitlist Confirmation — InterviewAI OS`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Waitlist Confirmed</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Thank you for joining the waitlist for InterviewAI. You are number <strong>#${count}</strong> in line.
        </p>
        <p style="color: #8f9cae; font-size: 14px; line-height: 1.6; margin-bottom: 0; text-align: center;">
            We are onboarding companies in cohorts and will notify you as soon as your recruiter portal is ready.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nThanks for joining the waitlist for InterviewAI. You are number #${count} in line.\n\nWe'll let you know as soon as your account is ready.`;

    return sendBaseEmail({ to, subject, html, text, type: 'notification' });
}

export async function sendFounderNotificationEmail(to: string, email: string, count: number, source: string) {
    const subject = `New Waitlist Signup: #${count}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">New Lead</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            A new waitlist lead has registered on the platform.
        </p>

        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; background-color: rgba(255,255,255,0.015); overflow: hidden;">
            <tr>
                <td style="padding: 16px 20px; border-bottom: 1px solid rgba(255,255,255,0.04); background-color: rgba(0,0,0,0.1);">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px;">Subscriber Email</td>
                            <td style="font-size: 14px; color: #ffffff; font-weight: 700;">${email}</td>
                        </tr>
                    </table>
                </td>
            </tr>
            <tr>
                <td style="padding: 16px 20px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="width: 50%;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Source Channel</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">${source}</div>
                            </td>
                            <td style="width: 50%; text-align: right;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Rank</div>
                                <div style="font-size: 18px; color: #00FF87; font-weight: 800; margin-top: 2px;">#${count}</div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `New Lead!\n\nEmail: ${email}\nSource: ${source}\nTotal Signups: ${count}`;

    return sendBaseEmail({ to, subject, html, text, type: 'notification' });
}

// Keep a generic fallback for simple internal emails
export async function sendEmail(args: { to: string, subject: string, html: string, text?: string, type?: EmailType, organizationId?: string, candidateId?: string, replyTo?: string, from?: string }) {
    return sendBaseEmail({
        ...args,
        text: args.text || args.html.replace(/<[^>]*>?/gm, ''),
        type: args.type || 'notification'
    });
}
