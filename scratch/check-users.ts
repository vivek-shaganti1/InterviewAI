import { db } from "../lib/db/adapters/postgres";
import { sql } from "drizzle-orm";

async function checkUsers() {
    console.log("=== CHECKING AUTH USERS IN POSTGRES ===");
    try {
        const users = await db.execute(sql`
            SELECT id, email, email_confirmed_at, last_sign_in_at, raw_user_meta_data 
            FROM auth.users 
            ORDER BY created_at DESC 
            LIMIT 5
        `);
        console.log("Auth Users:", JSON.stringify(users, null, 2));
    } catch (err) {
        console.error("Error querying auth.users. This table might only exist in Supabase external schema.", err);
    }
}

checkUsers().catch(console.error);
