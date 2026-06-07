import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import { db } from "./lib/db/adapters/postgres.js";
import { interviewRooms, candidateInvitations } from "./lib/db/schema.js";

async function query() {
    const rooms = await db.select().from(interviewRooms);
    console.log(`interview_rooms count: ${rooms.length}`);
    const invites = await db.select().from(candidateInvitations);
    console.log(`candidate_invitations count: ${invites.length}`);
    process.exit(0);
}
query();
