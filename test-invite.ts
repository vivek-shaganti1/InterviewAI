import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import { inviteCandidateAction } from "./app/enterprise/actions/rooms";
import { db } from "./lib/db/adapters/postgres";
import { interviewRooms } from "./lib/db/schema";
import { setAppOrgId } from "./lib/db/adapters/postgres";

async function test() {
    const rooms = await db.select().from(interviewRooms).limit(1);
    if (!rooms.length) { console.log("No rooms found"); process.exit(1); }
    
    // We need to set org id for RLS if RLS is enabled for this action?
    // Wait, the action uses `db` without setting app.current_org_id if it's called from a server action without context maybe?
    
    const res = await inviteCandidateAction(rooms[0].id, "test@test.com", "Test");
    console.log(res);
    process.exit(0);
}
test();
