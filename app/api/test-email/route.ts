import { NextResponse } from "next/server";
import { sendTestEmail } from "@/lib/email/resend";

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get('email');

    if (!email) {
        return NextResponse.json({ error: "Missing 'email' query parameter" }, { status: 400 });
    }

    try {
        const result = await sendTestEmail(email);

        if (result.success) {
            return NextResponse.json({ success: true, message: `Test email sent to ${email}`, id: result.id });
        } else {
            return NextResponse.json({ success: false, error: result.error }, { status: 500 });
        }
    } catch (e: any) {
        console.error("Test email route error:", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
