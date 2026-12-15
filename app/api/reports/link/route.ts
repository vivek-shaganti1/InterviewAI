import { NextResponse } from "next/server";
import { requireOrgPermission } from "@/lib/auth/api-guard";
import { getSessionReport, signReportLink } from "@/lib/reporting/services/session-report";
import { reportDisposition } from "@/lib/reporting/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Opens a stored report through a short-lived link created for this request. */
export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("sessionId");
  if (!sessionId) return NextResponse.json({ error: "Missing sessionId parameter" }, { status: 400 });

  const auth = await requireOrgPermission("view_reports");
  if (auth.response) return auth.response;

  try {
    const report = await getSessionReport(sessionId, auth.ctx.orgId);
    if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });

    const url = await signReportLink(report.storagePath);
    if (url) {
      const redirect = NextResponse.redirect(url, 302);
      redirect.headers.set("Cache-Control", "no-store");
      return redirect;
    }
    // No stored file: send the PDF itself.
    return new NextResponse(new Uint8Array(report.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": reportDisposition(report.candidateName, "inline"),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Report link error:", error);
    return NextResponse.json({ error: "Failed to open the report" }, { status: 500 });
  }
}
