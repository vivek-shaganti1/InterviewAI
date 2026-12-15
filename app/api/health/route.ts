import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/adapters/postgres";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One real check every few seconds per instance, however often this is called.
const CACHE_MS = 10_000;
const CHECK_TIMEOUT_MS = 5_000;
let last: { at: number; ok: boolean } | null = null;

const withTimeout = <T>(p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), CHECK_TIMEOUT_MS))]);

async function check(): Promise<boolean> {
  const results = await Promise.allSettled([
    withTimeout(Promise.resolve(db.execute(sql`select 1`))),
    withTimeout(
      fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
        cache: "no-store",
      }).then((r) => {
        if (!r.ok) throw new Error(`auth health ${r.status}`);
      })
    ),
  ]);
  results.forEach((r, i) => {
    if (r.status === "rejected") console.error(`[health] ${i === 0 ? "database" : "auth"} check failed:`, r.reason?.message ?? r.reason);
  });
  return results.every((r) => r.status === "fulfilled");
}

/** For an uptime monitor: 200 when the database and sign-in work, else 503. */
export async function GET() {
  if (!last || Date.now() - last.at > CACHE_MS) last = { ok: await check(), at: Date.now() };
  return NextResponse.json(
    { status: last.ok ? "ok" : "unavailable" },
    { status: last.ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
