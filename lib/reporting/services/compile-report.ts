import type { ReportData } from "../schemas/report.schema";
import { renderReportPdf } from "./render-pdf";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions, organizations } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

/** Looks up the company name and renders the PDF in this process. */
export async function compileReportPdf(data: ReportData): Promise<Buffer> {
  let companyName: string | null = null;
  try {
    const rows = await db
      .select({ name: organizations.name })
      .from(interviewSessions)
      .innerJoin(organizations, eq(organizations.id, interviewSessions.organizationId))
      .where(eq(interviewSessions.id, data.reportId))
      .limit(1);
    companyName = rows[0]?.name ?? null;
  } catch (err) {
    console.warn("[Report PDF] Could not read the organization name:", err);
  }
  return renderReportPdf(data, companyName);
}
