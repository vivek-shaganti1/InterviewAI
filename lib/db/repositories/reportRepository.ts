import { db } from '../index';
import { savedReports } from '../schema';
import { eq } from 'drizzle-orm';

/**
 * When DATABASE_URL is unset, `db` is null. Reads used to return []/null and
 * writes used to return a fabricated row, so a production misconfiguration
 * looked exactly like "this organization has no reports" instead of failing.
 */
function requireDb() {
  if (!db) {
    const message =
      '[DB] reportRepository requires a live database connection, but DATABASE_URL is not configured.';
    if (process.env.NODE_ENV === 'production') throw new Error(message);
    console.warn(`${message} Returning empty results (development only).`);
    return null;
  }
  return db;
}

export const reportRepository = {
  async saveReport(data: {
    candidateId: string;
    organizationId: string;
    sessionId?: string;
    reportPath?: string;
    pdfBuffer?: string;
    metadata?: any;
  }) {
    const client = requireDb();
    if (!client) {
      // Development only — never pretend a write succeeded in production.
      throw new Error('[DB] Cannot save a report without a database connection.');
    }

    // Idempotent per session: re-generating a report for the same session
    // updates the existing row rather than adding a duplicate.
    if (data.sessionId) {
      const result = await client.insert(savedReports).values(data)
        .onConflictDoUpdate({
          target: savedReports.sessionId,
          set: {
            reportPath: data.reportPath,
            pdfBuffer: data.pdfBuffer,
            metadata: data.metadata,
            generatedAt: new Date(),
          },
        })
        .returning();
      return result[0];
    }

    const result = await client.insert(savedReports).values(data).returning();
    return result[0];
  },

  async getReportsByOrganization(organizationId: string) {
    const client = requireDb();
    if (!client) return [];
    return await client.select().from(savedReports).where(eq(savedReports.organizationId, organizationId));
  },

  async getReportById(reportId: string) {
    const client = requireDb();
    if (!client) return null;
    const result = await client.select().from(savedReports).where(eq(savedReports.id, reportId));
    return result[0] ?? null;
  }
};
