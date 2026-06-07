import dotenv from "dotenv"; dotenv.config({ path: ".env.local" });
import { db } from "../lib/db/adapters/postgres.js";
import { emailLogs } from "../lib/db/schema.js";

async function query() {
    const logs = await db.select().from(emailLogs).orderBy(emailLogs.createdAt);
    console.log("Email logs in DB:");
    console.log(JSON.stringify(logs, null, 2));
    process.exit(0);
}
query();
