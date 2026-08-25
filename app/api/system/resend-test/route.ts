import { NextResponse } from 'next/server';
import { Resend } from 'resend';

import { verifyUserPermission } from '@/lib/auth/rbac';
import { requireUser } from "@/lib/auth/api-guard";

export async function GET(req: Request) {
    // Debug/self-test route: runs real LLM/provider chains. Never exposed in
    // production, and authenticated everywhere else.
    if (process.env.NODE_ENV === "production") {
        return new NextResponse(null, { status: 404 });
    }
    const debugAuth = await requireUser();
    if (debugAuth.response) return debugAuth.response;

    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
        return NextResponse.json({ error: authResult.error }, { status: 403 });
    }

    // A hardcoded shared secret used to live here, passed as a ?secret= query
    // parameter. It was committed to the repo, and query strings land in access
    // logs and referrers — so it protected nothing while leaking itself. The
    // manage_settings permission check above is the real gate.
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') || 'list';
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
        return NextResponse.json({ error: 'Missing RESEND_API_KEY in environment' }, { status: 500 });
    }

    const resend = new Resend(apiKey);

    try {
        if (action === 'list') {
            const list = await resend.webhooks.list();
            return NextResponse.json({ success: true, list });
        } else if (action === 'create') {
            const endpoint = searchParams.get('endpoint') || 'https://interviewai-os.vercel.app/api/webhooks/resend';
            const webhook = await resend.webhooks.create({
                endpoint,
                events: [
                    'email.sent',
                    'email.delivered',
                    'email.opened',
                    'email.clicked',
                    'email.bounced',
                    'email.complained'
                ]
            });
            return NextResponse.json({ success: true, webhook });
        } else if (action === 'delete') {
            const id = searchParams.get('id');
            if (!id) {
                return NextResponse.json({ error: 'Missing id for delete' }, { status: 400 });
            }
            const res = await resend.webhooks.remove(id);
            return NextResponse.json({ success: true, res });
        }
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    } catch (err: any) {
        console.error("Resend debug route error:", err);
        return NextResponse.json({ error: "Resend debug request failed" }, { status: 500 });
    }
}
