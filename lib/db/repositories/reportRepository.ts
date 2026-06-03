import { db } from '../index';
import { savedReports } from '../schema';
import { eq } from 'drizzle-orm';

export const reportRepository = {
  async saveReport(data: {
    candidateId: string;
    organizationId: string;
    sessionId?: string;
    reportPath?: string;
    pdfBuffer?: string;
    metadata?: any;
  }) {
    if (!db) {
      console.warn('[DB] Mocking saveReport because DB is uninitialized');
      return { id: crypto.randomUUID(), ...data, generatedAt: new Date() };
    }

    const result = await db.insert(savedReports).values(data).returning();
    return result[0];
  },

  async getReportsByOrganization(organizationId: string) {
    if (!db) {
      console.warn('[DB] Mocking getReportsByOrganization because DB is uninitialized');
      return [];
    }

    return await db.select().from(savedReports).where(eq(savedReports.organizationId, organizationId));
  },

  async getReportById(reportId: string) {
    if (!db) {
      console.warn('[DB] Mocking getReportById because DB is uninitialized');
      return null;
    }

    const result = await db.select().from(savedReports).where(eq(savedReports.id, reportId));
    return result[0];
  }
};
