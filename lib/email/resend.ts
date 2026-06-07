import { Resend } from 'resend';
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const apiKey = process.env.RESEND_API_KEY || '';
const resend = new Resend(apiKey);

export async function sendEmail({
    to,
    subject,
    html,
    type,
    organizationId,
    candidateId
}: {
    to: string;
    subject: string;
    html: string;
    type: 'invitation' | 'verification' | 'reminder' | 'completion' | 'notification';
    organizationId?: string;
    candidateId?: string;
}) {
    // If it's empty, skip dispatch gracefully
    if (!apiKey) {
        console.warn("RESEND_API_KEY is not set. Email delivery skipped gracefully.");
        if (organizationId) {
            await db.insert(emailLogs).values({
                organizationId,
                candidateId: candidateId || null,
                emailType: type,
                recipient: to,
                deliveryStatus: 'failed',
                metadata: { reason: "RESEND_API_KEY missing" }
            });
        }
        return { success: false, error: "API key missing" };
    }

    try {
        // Fallback email handles local testing with mock servers/etc.
        const fromEmail = process.env.RESEND_FROM_EMAIL || 'AI Interview Prep <noreply@vivekshaganti.com>';

        const data = await resend.emails.send({
            from: fromEmail,
            to,
            subject,
            html,
        });

        if (data.error) {
            console.error("Resend API error:", data.error);
            if (organizationId) {
                await db.insert(emailLogs).values({
                    organizationId,
                    candidateId: candidateId || null,
                    emailType: type,
                    recipient: to,
                    deliveryStatus: 'failed',
                    metadata: { error: data.error }
                });
            }
            return { success: false, error: data.error };
        }

        if (organizationId && data.data?.id) {
            await db.insert(emailLogs).values({
                organizationId,
                candidateId: candidateId || null,
                emailType: type,
                recipient: to,
                deliveryStatus: 'delivered',
                providerId: data.data.id
            });
        }

        return { success: true, id: data.data?.id };
    } catch (e: any) {
        console.error("Email dispatch failed:", e);
        if (organizationId) {
            await db.insert(emailLogs).values({
                organizationId,
                candidateId: candidateId || null,
                emailType: type,
                recipient: to,
                deliveryStatus: 'failed',
                metadata: { error: e.message }
            });
        }
        return { success: false, error: e.message };
    }
}

export const emailTemplates = {
    invitation: (name: string, orgName: string, role: string, link: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <!-- Header -->
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 24px; font-weight: 900; letter-spacing: -0.05em; color: #00FF87; display: inline-flex; align-items: center; gap: 8px;">
                    <span style="background: #00FF87; color: #000; padding: 4px 8px; border-radius: 8px; font-size: 16px; font-weight: 900; margin-right: 6px;">AI</span>
                    INTERVIEW OS
                </div>
                <div style="height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent); margin-top: 20px;"></div>
            </div>

            <!-- Content -->
            <div style="space-y: 20px;">
                <h2 style="font-size: 20px; font-weight: 800; color: #ffffff; margin-top: 0; text-align: center;">Technical Interview Invitation</h2>
                <p style="font-size: 15px; line-height: 1.6; color: #a1a1aa; text-align: center;">
                    Hi <strong>${name}</strong>, you have been invited by <strong>${orgName}</strong> to complete an automated technical assessment.
                </p>

                <!-- Position Box -->
                <div style="background-color: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.05); border-radius: 16px; padding: 20px; margin: 25px 0;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                            <td style="padding: 6px 0; font-size: 13px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Role Applied For</td>
                            <td style="padding: 6px 0; font-size: 15px; color: #ffffff; font-weight: 700; text-align: right;">${role}</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; font-size: 13px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Orchestration Environment</td>
                            <td style="padding: 6px 0; font-size: 15px; color: #00FF87; font-weight: 700; text-align: right;">AI Virtual Room</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; font-size: 13px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">Interview Duration</td>
                            <td style="padding: 6px 0; font-size: 15px; color: #ffffff; font-weight: 700; text-align: right;">45 Minutes</td>
                        </tr>
                    </table>
                </div>

                <!-- Description -->
                <div style="font-size: 14px; line-height: 1.6; color: #a1a1aa; background-color: rgba(0, 255, 135, 0.03); border-left: 3px solid #00FF87; padding: 12px 16px; border-radius: 0 12px 12px 0; margin-bottom: 25px;">
                    <strong>Interview Format:</strong> This session consists of interactive AI-led behavioral questioning followed by a real-time coding round (Judge0 verified runtime environment). Please ensure you have a stable network and webcam access active.
                </div>

                <!-- Button -->
                <div style="text-align: center; margin: 35px 0;">
                    <a href="${link}" style="display: inline-block; background-color: #00FF87; color: #000000; font-weight: 800; font-size: 15px; text-decoration: none; padding: 14px 32px; border-radius: 12px; box-shadow: 0 0 20px rgba(0, 255, 135, 0.3); transition: all 0.3s ease;">
                        Enter Secure Interview Room
                    </a>
                </div>

                <!-- Footer Notice -->
                <p style="font-size: 12px; color: #71717a; text-align: center; margin-top: 30px;">
                    This single-use invitation token is valid for <strong>7 days</strong>.<br />
                    For assistance, please contact the hiring team at <strong>${orgName}</strong>.
                </p>
            </div>
        </div>
    `,
    verification: (name: string, token: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">Verify your email address</h2>
            <p>Hi ${name},</p>
            <p>Please use the following verification code to access your interview session:</p>
            <div style="margin: 30px 0; font-size: 24px; font-weight: bold; letter-spacing: 5px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); padding: 20px; text-align: center; border-radius: 12px; color: #00FF87;">
                ${token}
            </div>
            <p style="font-size: 12px; color: #71717a;">This code is valid for 15 minutes.</p>
        </div>
    `,
    reminder: (name: string, orgName: string, link: string, timeframe: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">Reminder: AI Interview in ${timeframe}</h2>
            <p>Hi ${name},</p>
            <p>Your AI interview for <strong>${orgName}</strong> is expiring soon.</p>
            <p>Please ensure you complete it within the next ${timeframe}.</p>
            <div style="margin: 30px 0; text-align: center;">
                <a href="${link}" style="display: inline-block; background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Complete Interview Now</a>
            </div>
        </div>
    `,
    completion: (name: string, orgName: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">Interview Completed</h2>
            <p>Hi ${name},</p>
            <p>You have successfully completed your AI interview for <strong>${orgName}</strong>.</p>
            <p style="color: #00FF87;">Your results have been forwarded to the hiring team. They will be in touch with next steps.</p>
        </div>
    `,
    notification: (recruiterName: string, candidateName: string, event: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #ffffff; text-align: center;">Candidate Update: ${candidateName}</h2>
            <p>Hi ${recruiterName},</p>
            <p><strong>${candidateName}</strong> has just <strong>${event}</strong>.</p>
            <p>Log in to your dashboard to view the latest details.</p>
        </div>
    `,
    waitlist_confirmation: (email: string, count: number) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <div style="text-align: center; margin-bottom: 30px;">
                <div style="font-size: 24px; font-weight: 900; letter-spacing: -0.05em; color: #00FF87; display: inline-flex; align-items: center; gap: 8px;">
                    <span style="background: #00FF87; color: #000; padding: 4px 8px; border-radius: 8px; font-size: 16px; font-weight: 900; margin-right: 6px;">AI</span>
                    INTERVIEW OS
                </div>
                <div style="height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent); margin-top: 20px;"></div>
            </div>
            <h2 style="color: #ffffff; text-align: center;">You're on the waitlist!</h2>
            <p>Hi there,</p>
            <p>Thank you for signing up for early access to AI Interview OS. We're thrilled to have you join our early adopter circle.</p>
            <p>You are currently number <strong>#${count}</strong> in line. We'll reach out as soon as we're ready to onboard you to the platform.</p>
            <p style="font-size: 12px; color: #71717a; margin-top: 40px; text-align: center;">
                © 2026 AI Interview Prep. All rights reserved.
            </p>
        </div>
    `,
    founder_notification: (email: string, count: number, source: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background-color: #0b0f19; color: #f4f4f5; border-radius: 24px; border: 1px solid rgba(255,255,255,0.05); padding: 40px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
            <h2 style="color: #00FF87; text-align: center;">New Lead Signed Up! 🚀</h2>
            <div style="height: 1px; background: rgba(255,255,255,0.1); margin: 20px 0;"></div>
            <p>A new recruiter/enterprise lead has joined the waitlist:</p>
            <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
                <tr>
                    <td style="padding: 8px 0; color: #71717a; font-weight: bold; text-transform: uppercase; font-size: 12px;">Email</td>
                    <td style="padding: 8px 0; color: #ffffff; font-weight: bold; text-align: right;">${email}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #71717a; font-weight: bold; text-transform: uppercase; font-size: 12px;">Source</td>
                    <td style="padding: 8px 0; color: #00FF87; font-weight: bold; text-align: right;">${source}</td>
                </tr>
                <tr>
                    <td style="padding: 8px 0; color: #71717a; font-weight: bold; text-transform: uppercase; font-size: 12px;">Position in Line</td>
                    <td style="padding: 8px 0; color: #ffffff; font-weight: bold; text-align: right;">#${count}</td>
                </tr>
            </table>
        </div>
    `
};
