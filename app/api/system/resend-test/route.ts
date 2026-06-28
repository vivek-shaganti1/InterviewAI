import { NextResponse } from 'next/server';
import { Resend } from 'resend';

import { verifyUserPermission } from '@/lib/auth/rbac';

export async function GET(req: Request) {
    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
        return NextResponse.json({ error: authResult.error }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const secret = searchParams.get('secret');
    if (secret !== 'vivek-secret-12345') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
        return NextResponse.json({ error: err.message || err }, { status: 500 });
    }
}
