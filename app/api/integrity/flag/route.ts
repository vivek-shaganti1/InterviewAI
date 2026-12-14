import { NextResponse } from "next/server";
import { db } from "@/lib/db/adapters/postgres";
import { interviewSessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireSessionAccess } from "@/lib/auth/api-guard";

// Free-text status was previously written straight into the session row.
const IntegrityStatusSchema = z.enum(["GOOD", "FLAGGED"]);

export async function POST(req: Request) {
  try {
    const { sessionId, status } = await req.json();

    if (!sessionId || !status) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const parsedStatus = IntegrityStatusSchema.safeParse(status);
    if (!parsedStatus.success) {
      return NextResponse.json({ error: "Invalid integrity status" }, { status: 400 });
    }

    // AuthZ: anyone could previously flag any session in any tenant.
    const auth = await requireSessionAccess(sessionId);
    if (auth.response) return auth.response;

    // A candidate's browser may raise a flag but never clear one; only the
    // hiring team can set a session back to GOOD.
    if (auth.access.via === "candidate" && parsedStatus.data !== "FLAGGED") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [updatedSession] = await db
      .update(interviewSessions)
      .set({ integrityStatus: parsedStatus.data })
      .where(eq(interviewSessions.id, auth.access.sessionId))
      .returning();

    if (auth.access.via === "candidate") return NextResponse.json({ success: true });
    return NextResponse.json({ success: true, session: updatedSession });
  } catch (err) {
    console.error("Failed to flag session integrity status:", err);
    return NextResponse.json({ error: "Failed to update integrity status" }, { status: 500 });
  }
}
