import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { deleteOldMonitoringData, retentionDays } from "@/lib/privacy/retention";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily clean-up, called by Vercel Cron with CRON_SECRET. Does nothing until
 * MONITORING_RETENTION_DAYS is set. Add ?dryRun=1 to count without deleting.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const days = retentionDays(process.env.MONITORING_RETENTION_DAYS);
  if (days === null) return NextResponse.json({ success: true, skipped: "MONITORING_RETENTION_DAYS is not set" });

  const result = await deleteOldMonitoringData(days, new URL(req.url).searchParams.get("dryRun") === "1");
  console.log("[retention]", JSON.stringify(result));
  return NextResponse.json({ success: true, ...result }, { status: result.failed ? 500 : 200 });
}
