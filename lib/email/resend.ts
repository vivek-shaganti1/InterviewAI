import { Resend } from 'resend';
import { db } from "@/lib/db/adapters/postgres";
import { emailLogs } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const resend = new Resend(process.env.RESEND_API_KEY || 're_dummy_key'); // Fail gracefully if missing but initialized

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
    if (!process.env.RESEND_API_KEY) {
        console.warn("RESEND_API_KEY is not set. Email delivery skipped gracefully.");
        // Still log it as failed/skipped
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
        const data = await resend.emails.send({
            from: 'AI Interview Prep <noreply@vivekshaganti.com>', // MUST BE A VERIFIED DOMAIN ON RESEND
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
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>You've been invited to an AI Interview</h2>
            <p>Hi ${name},</p>
            <p><strong>${orgName}</strong> has invited you to complete an AI-led technical interview for the <strong>${role}</strong> role.</p>
            <p>Please click the link below to verify your identity and start the interview.</p>
            <div style="margin: 30px 0;">
                <a href="${link}" style="background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Start Interview</a>
            </div>
            <p style="font-size: 12px; color: #666;">This link will expire in 7 days.</p>
        </div>
    `,
    verification: (name: string, token: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Verify your email address</h2>
            <p>Hi ${name},</p>
            <p>Please use the following verification code to access your interview session:</p>
            <div style="margin: 30px 0; font-size: 24px; font-weight: bold; letter-spacing: 5px; background: #f4f4f5; padding: 20px; text-align: center; border-radius: 8px;">
                ${token}
            </div>
            <p style="font-size: 12px; color: #666;">This code is valid for 15 minutes.</p>
        </div>
    `,
    reminder: (name: string, orgName: string, link: string, timeframe: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Reminder: AI Interview in ${timeframe}</h2>
            <p>Hi ${name},</p>
            <p>Your AI interview for <strong>${orgName}</strong> is expiring soon.</p>
            <p>Please ensure you complete it within the next ${timeframe}.</p>
            <div style="margin: 30px 0;">
                <a href="${link}" style="background-color: #00FF87; color: #000; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Complete Interview Now</a>
            </div>
        </div>
    `,
    completion: (name: string, orgName: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Interview Completed</h2>
            <p>Hi ${name},</p>
            <p>You have successfully completed your AI interview for <strong>${orgName}</strong>.</p>
            <p>Your results have been forwarded to the hiring team. They will be in touch with next steps.</p>
        </div>
    `,
    notification: (recruiterName: string, candidateName: string, event: string) => `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Candidate Update: ${candidateName}</h2>
            <p>Hi ${recruiterName},</p>
            <p><strong>${candidateName}</strong> has just <strong>${event}</strong>.</p>
            <p>Log in to your dashboard to view the latest details.</p>
        </div>
    `
};
