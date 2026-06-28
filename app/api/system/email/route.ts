import { NextResponse } from 'next/server';

import { verifyUserPermission } from '@/lib/auth/rbac';

export async function GET() {
    const authResult = await verifyUserPermission('manage_settings');
    if (!authResult.authorized) {
        return NextResponse.json({ error: authResult.error }, { status: 403 });
    }

    const isConfigured = !!process.env.RESEND_API_KEY;
    const provider = isConfigured ? 'resend' : 'mock';

    return NextResponse.json({ 
        configured: isConfigured,
        provider,
        domain: "interviewai.qzz.io"
    }, { status: 200 });
}
