import { NextResponse } from 'next/server';
import { EmailService } from '@/lib/email/email.service';

export async function GET() {
    const status = EmailService.getStatus();

    return NextResponse.json(status, { status: 200 });
}
