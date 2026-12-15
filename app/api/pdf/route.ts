import { NextResponse } from "next/server";
import { verifyUserPermission } from "@/lib/auth/rbac";
import { createAuditLog } from "@/lib/auth/audit";
import { buildReportDataFromEvaluations } from "@/lib/reporting/build-report-data";
import { renderReportPdf } from "@/lib/reporting/services/render-pdf";
import { getSessionReport } from "@/lib/reporting/services/session-report";
import { reportDisposition } from "@/lib/reporting/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
    try {
        const { sessionId, candidateName, evaluations } = await req.json();

        const authResult = await verifyUserPermission("export_data");
        if (!authResult.authorized || !authResult.orgId) {
            return NextResponse.json({ error: authResult.error }, { status: 403 });
        }

        let pdf: Buffer;
        let name: string;

        if (sessionId) {
            const report = await getSessionReport(String(sessionId), authResult.orgId);
            if (!report) return NextResponse.json({ error: "Session not found" }, { status: 404 });
            pdf = report.pdf;
            name = report.candidateName;

            await createAuditLog({
                userId: authResult.user?.id,
                userEmail: authResult.userEmail,
                organizationId: authResult.orgId,
                action: "export_report",
                targetType: "session",
                targetId: sessionId,
                severity: "info",
                metadata: { sessionId, candidateName: name, cache: report.cached }
            });
        } else {
            // No stored session: report only on the evaluations that were sent.
            name = typeof candidateName === "string" && candidateName.trim() ? candidateName : "Candidate";
            const reportId = `REP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
            pdf = await renderReportPdf(buildReportDataFromEvaluations(evaluations, name, reportId), null);
        }

        return new NextResponse(new Uint8Array(pdf), {
            status: 200,
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": reportDisposition(name, "attachment")
            }
        });
    } catch (error) {
        console.error("Report export error:", error);
        return NextResponse.json({ error: "Failed to generate the PDF" }, { status: 500 });
    }
}
