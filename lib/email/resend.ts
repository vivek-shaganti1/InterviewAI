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

function wrapInShell(title: string, bodyContent: string) {
    const logoUrl = "https://interviewai.qzz.io/apple-icon-v2.png";
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>${title}</title>
            <style>
                body { margin: 0; padding: 0; background-color: #05070f; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
                table, td { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
                img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
                p { display: block; margin: 13px 0; }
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
            <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #0b0f19; border: 1px solid rgba(255,255,255,0.06); border-radius: 24px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.45);">
                <!-- Header -->
                <tr>
                    <td align="center" style="padding: 40px 40px 20px 40px; border-bottom: 1px solid rgba(255,255,255,0.04); background-color: rgba(255,255,255,0.01);">
                        <table border="0" cellpadding="0" cellspacing="0" width="100%">
                            <tr>
                                <td align="center" style="padding-bottom: 12px;">
                                    <img src="${logoUrl}" alt="InterviewAI" width="48" height="48" style="display: block; border-radius: 12px; box-shadow: 0 0 15px rgba(0, 255, 136, 0.2);" />
                                </td>
                            </tr>
                            <tr>
                                <td align="center">
                                    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11px; font-weight: 900; letter-spacing: 0.15em; color: #00FF87; text-transform: uppercase;">
                                        AI Interview OS
                                    </div>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Body -->
                <tr>
                    <td style="padding: 40px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                        ${bodyContent}
                    </td>
                </tr>
                <!-- Footer -->
                <tr>
                    <td align="center" style="padding: 30px 40px; border-top: 1px solid rgba(255,255,255,0.04); background-color: rgba(0,0,0,0.15);">
                        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12px; color: #515d6c; margin: 0; line-height: 1.6;">
                            This is an automated operational transmission from <strong>InterviewAI OS</strong>.<br/>
                            Empowering technical hiring with autonomous multi-agent evaluations.
                        </p>
                        <p style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 11px; color: #3b4554; margin-top: 10px; margin-bottom: 0;">
                            © 2026 InterviewAI Inc. All rights reserved. • <a href="https://interviewai.qzz.io" style="color: #00FF87; text-decoration: none;">Platform Link</a>
                        </p>
                    </td>
                </tr>
            </table>
        </body>
        </html>
    `;
}

export async function sendOrganizationInviteEmail(to: string, role: string, orgName: string, inviteLink: string, organizationId: string) {
    const subject = `You have been invited to join ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Team Collaboration Invite</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            You have been invited to join the management workspace for <strong>${orgName}</strong> on the AI Interview platform.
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
                            <td style="font-size: 16px; color: #00FF87; font-weight: 700; text-align: right;">${orgName}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px; box-shadow: 0 0 15px rgba(0, 255, 136, 0.25);">
                    <a href="${inviteLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 900; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Accept & Join Team
                    </a>
                </td>
            </tr>
        </table>
        
        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            This invitation link is intended strictly for the recipient. If you did not expect this, you can safely ignore this email.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nYou have been invited to join the management workspace for ${orgName} as a ${role}.\n\nAccept your invitation here: ${inviteLink}\n\nIf you did not expect this invitation, please ignore this email.`;

    return sendBaseEmail({ to, subject, html, text, type: 'organization_invite', organizationId });
}

export async function sendInterviewLinkEmail(to: string, candidateName: string, orgName: string, roleAppliedFor: string, interviewLink: string, organizationId: string, candidateId?: string) {
    const subject = `Technical Assessment: ${roleAppliedFor} at ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Technical Assessment Invite</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Hi <strong>${candidateName}</strong>, you have been invited to complete an automated technical assessment for the following position:
        </p>

        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.05); border-radius: 12px; background-color: rgba(255,255,255,0.01);">
            <tr>
                <td style="padding: 16px 20px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px;">Target Position</td>
                            <td style="font-size: 12px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; padding-bottom: 4px; text-align: right;">Hiring Team</td>
                        </tr>
                        <tr>
                            <td style="font-size: 16px; color: #ffffff; font-weight: 700;">${roleAppliedFor}</td>
                            <td style="font-size: 16px; color: #00FF87; font-weight: 700; text-align: right;">${orgName}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <div style="font-size: 13px; line-height: 1.6; color: #8f9cae; background-color: rgba(0, 255, 135, 0.02); border-left: 3px solid #00FF87; padding: 14px 18px; border-radius: 0 12px 12px 0; margin-bottom: 30px;">
            <strong>Interview Format:</strong> This session consists of interactive AI-led behavioral questioning followed by a real-time coding round in our secure online editor environment.
        </div>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px; box-shadow: 0 0 15px rgba(0, 255, 136, 0.25);">
                    <a href="${interviewLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 900; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Enter Secure Interview Room
                    </a>
                </td>
            </tr>
        </table>

        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            Please ensure you are in a quiet environment with a stable internet connection. Good luck!
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi ${candidateName},\n\nYou have been invited by ${orgName} to complete an automated technical assessment for the role of ${roleAppliedFor}.\n\nEnter Secure Interview Room: ${interviewLink}`;

    return sendBaseEmail({ to, subject, html, text, type: 'interview_link', organizationId, candidateId });
}

export async function sendEvaluationReportEmail(to: string, candidateName: string, orgName: string, reportLink: string, organizationId: string, candidateId?: string) {
    const subject = `Interview Evaluation Ready: ${candidateName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Evaluation Dossier Synthesized</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            The autonomous evaluation for candidate <strong>${candidateName}</strong> is complete. The Unified Decision Engine has compiled the results.
        </p>

        <!-- Candidate Score Summary Card -->
        <table align="center" border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 30px; border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; background-color: rgba(255,255,255,0.015); overflow: hidden;">
            <tr>
                <td style="padding: 20px; border-bottom: 1px solid rgba(255,255,255,0.04); background-color: rgba(0,0,0,0.15);">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td>
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Assessed Profile</div>
                                <div style="font-size: 18px; color: #ffffff; font-weight: 800; margin-top: 2px;">${candidateName}</div>
                            </td>
                            <td align="right">
                                <span style="background-color: rgba(0, 255, 136, 0.1); border: 1px solid rgba(0, 255, 136, 0.2); color: #00FF87; padding: 6px 12px; border-radius: 8px; font-size: 11px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.05em;">
                                    Report Compiled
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
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">Evaluated (Judge0 Scored)</div>
                            </td>
                            <td style="width: 50%; padding-bottom: 16px; padding-left: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">System Design</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">AI Analyzed & Checked</div>
                            </td>
                        </tr>
                        <tr>
                            <td style="width: 50%; padding-right: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Communication</div>
                                <div style="font-size: 14px; color: #ffffff; font-weight: 700; margin-top: 2px;">Confidence & Logic Score</div>
                            </td>
                            <td style="width: 50%; padding-left: 10px;">
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Security & Proctoring</div>
                                <div style="font-size: 14px; color: #00FF87; font-weight: 700; margin-top: 2px;">Fully Monitored</div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>

        <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto 30px auto;">
            <tr>
                <td align="center" bgcolor="#00FF87" style="border-radius: 10px; box-shadow: 0 0 15px rgba(0, 255, 136, 0.25);">
                    <a href="${reportLink}" target="_blank" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 15px; font-weight: 900; color: #000000; text-decoration: none; padding: 14px 32px; display: inline-block;">
                        Open Recruiter Dashboard
                    </a>
                </td>
            </tr>
        </table>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nThe AI Interview for ${candidateName} has concluded and the evaluation report is now ready for your review.\n\nView Full Report: ${reportLink}`;

    return sendBaseEmail({ to, subject, html, text, type: 'evaluation_report', organizationId, candidateId });
}

export async function sendTestEmail(to: string) {
    const subject = `Test Email Integration`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Integration Active</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            This is a test email sent from the newly configured InterviewAI Resend integration using the production domain.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `This is a test email sent from the newly configured InterviewAI Resend integration using the production domain.`;

    return sendBaseEmail({ to, subject, html, text, type: 'test' });
}

export async function sendCandidateCompletionEmail(to: string, candidateName: string, orgName: string, organizationId?: string, candidateId?: string) {
    const subject = `Assessment Completed — ${orgName}`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Assessment Concluded</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Hi <strong>${candidateName}</strong>, thank you for completing your technical assessment. Your response is secure.
        </p>

        <div style="background-color: rgba(255, 255, 255, 0.01); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 16px; padding: 24px; margin-bottom: 30px; text-align: center;">
            <p style="color: #00FF87; font-size: 16px; font-weight: 700; margin-top: 0; margin-bottom: 8px;">Evaluation Submitted Successfully</p>
            <p style="color: #8f9cae; font-size: 13px; line-height: 1.5; margin: 0;">
                Our multi-agent hiring engines are processing your coding challenges and voice transcripts. The hiring team at <strong>${orgName}</strong> will review the evaluation and contact you directly with next steps.
            </p>
        </div>

        <p style="color: #515d6c; font-size: 12px; line-height: 1.5; margin-bottom: 0; text-align: center;">
            Thank you for using the AI Interview OS to showcase your skills.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi ${candidateName},\n\nYou have successfully completed your AI interview for ${orgName}.\nYour results have been forwarded to the hiring team. They will be in touch with next steps.`;

    return sendBaseEmail({ to, subject, html, text, type: 'completion', organizationId, candidateId });
}

export async function sendWaitlistConfirmationEmail(to: string, count: number) {
    const subject = `You're on the waitlist! — AI Interview OS`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">You're on the list!</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            Thanks for joining the waitlist for InterviewAI. You are number <strong>#${count}</strong> in line.
        </p>
        <p style="color: #8f9cae; font-size: 14px; line-height: 1.6; margin-bottom: 0; text-align: center;">
            We're working hard to build the future of technical interviewing, and we'll let you know as soon as your account is ready.
        </p>
    `;
    const html = wrapInShell(subject, bodyContent);
    const text = `Hi,\n\nThanks for joining the waitlist for InterviewAI. You are number #${count} in line.\n\nWe're working hard to build the future of technical interviewing, and we'll let you know as soon as your account is ready.`;

    return sendBaseEmail({ to, subject, html, text, type: 'notification' });
}

export async function sendFounderNotificationEmail(to: string, email: string, count: number, source: string) {
    const subject = `New Waitlist Lead: #${count} 🚀`;
    const bodyContent = `
        <h2 style="color: #ffffff; font-size: 22px; font-weight: 800; margin-top: 0; margin-bottom: 16px; text-align: center;">Lead Registered</h2>
        <p style="color: #8f9cae; font-size: 15px; line-height: 1.6; margin-bottom: 24px; text-align: center;">
            A new recruiter lead has registered on the platform waitlist.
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
                                <div style="font-size: 11px; color: #515d6c; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Waitlist Rank</div>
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
export async function sendEmail(args: { to: string, subject: string, html: string, text?: string, type?: EmailType, organizationId?: string, candidateId?: string }) {
    return sendBaseEmail({
        ...args,
        text: args.text || args.html.replace(/<[^>]*>?/gm, ''),
        type: args.type || 'notification'
    });
}
