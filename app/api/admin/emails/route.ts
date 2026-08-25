import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { emailLogs } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { verifyUserPermission } from "@/lib/auth/rbac";

export async function GET() {
    // Email logs contain candidate PII. Require an authenticated org member with
    // audit-log access, and scope results to that member's organization only.
    const auth = await verifyUserPermission('view_audit_logs');
    if (!auth.authorized || !auth.orgId) {
        return NextResponse.json(
            { success: false, error: auth.error || 'Unauthorized' },
            { status: auth.user ? 403 : 401 }
        );
    }

    try {
        const dbClient = db!;
        const logs = await dbClient
            .select()
            .from(emailLogs)
            .where(eq(emailLogs.organizationId, auth.orgId))
            .orderBy(desc(emailLogs.createdAt))
            .limit(500);

        return NextResponse.json({ success: true, data: { logs } });
    } catch (e: any) {
        console.error("Email logs fetch error", e);
        return NextResponse.json({ success: false, error: "Failed to load email logs" }, { status: 500 });
    }
}
