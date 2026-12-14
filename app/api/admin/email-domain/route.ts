import { NextResponse } from "next/server";
import { verifyUserPermission } from "@/lib/auth/rbac";
import { checkEmailDomain } from "@/lib/email/domainHealth";

// DNS lookups must run on each request: the point is to see a record the
// moment it is added in Cloudflare.
export const dynamic = "force-dynamic";

export async function GET() {
    const auth = await verifyUserPermission("view_audit_logs");
    if (!auth.authorized || !auth.orgId) {
        return NextResponse.json(
            { success: false, error: auth.error || "Unauthorized" },
            { status: auth.user ? 403 : 401 }
        );
    }

    try {
        const health = await checkEmailDomain();
        return NextResponse.json({ success: true, data: health });
    } catch (e) {
        console.error("Email domain check failed", e);
        return NextResponse.json({ success: false, error: "Domain check failed" }, { status: 500 });
    }
}
