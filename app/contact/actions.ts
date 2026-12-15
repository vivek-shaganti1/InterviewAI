"use server";

import { z } from "zod";
import { sendEmail } from "@/lib/email/resend";

const ContactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(320),
  companySize: z.string().trim().max(40),
  message: z.string().trim().min(1).max(4000),
  // Hidden field. People leave it empty; form-filling bots usually do not.
  website: z.string().max(200),
});

export type ContactResult = { ok: true } | { ok: false; error: string };

const esc = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function sendContactMessage(formData: FormData): Promise<ContactResult> {
  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = ContactSchema.safeParse({
    name: field("name"),
    email: field("email").trim(),
    companySize: field("companySize"),
    message: field("message"),
    website: field("website"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Please check your name, email and message, then try again." };
  }
  const { name, email, companySize, message, website } = parsed.data;
  if (website) return { ok: true };

  const to = process.env.FOUNDER_NOTIFY_EMAIL;
  if (!to) {
    console.error("[contact] FOUNDER_NOTIFY_EMAIL is not set. The message was not sent.");
    return { ok: false, error: "The contact form is not available right now. Your message was not sent." };
  }

  const text = `Name: ${name}\nEmail: ${email}\nCompany size: ${companySize || "not given"}\n\n${message}`;
  const result = await sendEmail({
    to,
    subject: "InterviewAI contact form",
    text,
    html: `<pre style="font-family:sans-serif;white-space:pre-wrap">${esc(text)}</pre>`,
    replyTo: email,
  });
  if (!result.success) {
    return { ok: false, error: "Your message could not be sent. Please try again later." };
  }
  return { ok: true };
}
