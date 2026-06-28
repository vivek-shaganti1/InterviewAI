import { db } from "@/lib/db/adapters/postgres";
import { securityAuditLogs } from "@/lib/db/schema";
import { headers } from "next/headers";

export interface AuditLogParams {
  userId?: string | null;
  userEmail?: string | null;
  organizationId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  severity?: 'info' | 'warning' | 'critical';
  metadata?: any;
}

export async function createAuditLog(params: AuditLogParams) {
  if (!db) return;

  try {
    let ipAddress = '127.0.0.1';
    let userAgent = 'unknown';

    try {
      const reqHeaders = await headers();
      ipAddress = reqHeaders.get('x-forwarded-for')?.split(',')[0] || reqHeaders.get('x-real-ip') || '127.0.0.1';
      userAgent = reqHeaders.get('user-agent') || 'unknown';
    } catch {
      // Ignored if headers() is called outside request context (e.g. CLI, tests, background processes)
    }

    await db.insert(securityAuditLogs).values({
      userId: params.userId || null,
      userEmail: params.userEmail || null,
      organizationId: params.organizationId || null,
      action: params.action,
      targetType: params.targetType || null,
      targetId: params.targetId || null,
      severity: params.severity || 'info',
      metadata: params.metadata || {},
      ipAddress,
      userAgent,
    });
  } catch (err) {
    console.error("[AuditLog Error] Failed to create audit log:", err);
  }
}
