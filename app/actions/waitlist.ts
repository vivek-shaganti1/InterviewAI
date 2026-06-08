"use server";

import { db } from "@/lib/db/adapters/postgres";
import { waitlistSignups } from "@/lib/db/schema";
import { sendEmail, emailTemplates } from "@/lib/email/resend";
import { count } from "drizzle-orm";

export async function joinWaitlistAction(email: string, source: string = "landing_page") {
    if (!email || !email.includes("@")) {
        return { success: false, error: "Please provide a valid email address." };
    }

    try {
        const dbClient = db!;

        // 1. Save email to waitlist_signups
        await dbClient.insert(waitlistSignups).values({
            email: email.trim().toLowerCase(),
            source,
        });

        // 2. Fetch the current total waitlist count
        const result = await dbClient.select({ value: count() }).from(waitlistSignups);
        const signupCount = result[0]?.value || 1;

        // 3. Send confirmation email to subscriber via Resend
        await sendEmail({
            to: email,
            subject: "You're on the waitlist! — AI Interview OS",
            html: emailTemplates.waitlist_confirmation(email, signupCount),
            type: "notification"
        });

        // 4. Notify founder
        const founderEmail = process.env.FOUNDER_NOTIFY_EMAIL || "vivekshaganti@gmail.com";
        await sendEmail({
            to: founderEmail,
            subject: "New Lead Signed Up! 🚀",
            html: emailTemplates.founder_notification(email, signupCount, source),
            type: "notification"
        });

        return { 
            success: true, 
            message: "Successfully joined waitlist!", 
            signupCount 
        };
    } catch (e: any) {
        // Handle unique constraint violation gracefully
        if (e.message?.includes("unique") || e.code === "23505") {
            try {
                const result = await db!.select({ value: count() }).from(waitlistSignups);
                const signupCount = result[0]?.value || 1;
                return { 
                    success: true, 
                    message: "You are already on the waitlist!", 
                    signupCount 
                };
            } catch (innerError) {
                return { success: true, message: "You are already on the waitlist!" };
            }
        }

        console.error("Waitlist error:", e);
        const underlyingError = String(e.cause || e);
        return { success: false, error: \`Database Error: \${underlyingError}\` };
    }
}

export async function getWaitlistCountAction() {
    try {
        const dbClient = db!;
        const result = await dbClient.select({ value: count() }).from(waitlistSignups);
        return { success: true, count: result[0]?.value || 0 };
    } catch (e: any) {
        console.error("Failed to fetch waitlist count:", e);
        return { success: false, count: 427 }; // Fallback count if db not accessible
    }
}
