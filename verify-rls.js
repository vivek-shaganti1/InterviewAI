import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function checkRLS() {
    const res = await pool.query(`
        SELECT relname, relrowsecurity 
        FROM pg_class 
        WHERE relnamespace = 'public'::regnamespace AND relkind = 'r';
    `);
    
    let allEnabled = true;
    for (const row of res.rows) {
        if (!row.relrowsecurity) {
            console.log(`[!] RLS is DISABLED on table: ${row.relname}`);
            allEnabled = false;
        }
    }
    if (allEnabled) {
        console.log("[+] RLS is ENABLED on all tables.");
    }
    process.exit(0);
}

checkRLS().catch(console.error);
