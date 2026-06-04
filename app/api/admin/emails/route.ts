import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { emailLogs } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
    try {
        const dbClient = db!;
        // Fetch all email logs
        const logs = await dbClient.select().from(emailLogs).orderBy(desc(emailLogs.createdAt));

        return NextResponse.json({ success: true, data: { logs } });
    } catch (e: any) {
        console.error("Email logs fetch error", e);
        return NextResponse.json({ success: false, error: e.message }, { status: 500 });
    }
}
