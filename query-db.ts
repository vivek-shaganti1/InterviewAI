import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import { db } from "./lib/db/adapters/postgres";
import { users, recruiterMembers } from "./lib/db/schema";

async function query() {
    const userList = await db.select().from(users);
    console.log("Users in DB:");
    console.log(JSON.stringify(userList, null, 2));

    const memberList = await db.select().from(recruiterMembers);
    console.log("Recruiter Members in DB:");
    console.log(JSON.stringify(memberList, null, 2));
    process.exit(0);
}
query();
