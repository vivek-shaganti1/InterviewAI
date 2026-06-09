import { NextResponse } from 'next/server';

export async function GET() {
    const isConfigured = !!process.env.RESEND_API_KEY;
    const provider = isConfigured ? 'resend' : 'mock';

    return NextResponse.json({ 
        configured: isConfigured,
        provider,
        domain: "interviewai.qzz.io"
    }, { status: 200 });
}
