import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions } from "@/lib/db/schema";
import { getAuthedUser, requireOrgPermission } from "@/lib/auth/api-guard";
import { getSessionReport } from "@/lib/reporting/services/session-report";
import { reportDisposition } from "@/lib/reporting/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

const DEV_TEST_USER = "00000000-0000-0000-0000-000000000000";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("reportId") || searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "Missing reportId or sessionId parameter" }, { status: 400 });
  }

  try {
    let orgId: string | null = null;
    if (process.env.NODE_ENV === "development" && (await getAuthedUser())?.id === DEV_TEST_USER) {
      // Local end-to-end scripts have no membership row: use the session's own organization.
      const rows = await db.select({ orgId: interviewSessions.organizationId })
        .from(interviewSessions).where(eq(interviewSessions.id, sessionId)).limit(1);
      orgId = rows[0]?.orgId ?? null;
    } else {
      const auth = await requireOrgPermission("view_reports");
      if (auth.response) return auth.response;
      orgId = auth.ctx.orgId;
    }

    const report = orgId
      ? await getSessionReport(sessionId, orgId, { refresh: searchParams.get("refresh") === "true" })
      : null;
    if (!report) return NextResponse.json({ error: "Interview session not found" }, { status: 404 });

    return new NextResponse(new Uint8Array(report.pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": reportDisposition(
          report.candidateName,
          searchParams.get("download") === "true" ? "attachment" : "inline",
        ),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Report generation error:", error);
    return NextResponse.json({ error: "Failed to generate the report" }, { status: 500 });
  }
}
