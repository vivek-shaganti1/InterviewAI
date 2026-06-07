import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function fixRLS() {
    console.log("=== FIXING RLS DEFECTS ===");
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Fix users table RLS
        console.log(`Fixing RLS for users table (must allow self-access)`);
        await client.query(`DROP POLICY IF EXISTS "Tenant Isolation for users" ON users;`);
        await client.query(`DROP POLICY IF EXISTS "Users can access their own data" ON users;`);
        
        await client.query(`
            CREATE POLICY "Users can access their own data" ON users
            AS PERMISSIVE FOR ALL
            TO authenticated
            USING ( id = auth.uid() OR organization_id = current_setting('app.current_org_id', true)::uuid )
            WITH CHECK ( id = auth.uid() OR organization_id = current_setting('app.current_org_id', true)::uuid );
        `);

        // We also might need to fix candidates if candidates can't read their own rows? 
        // No, candidates don't login via auth.uid() currently in the same way, but wait, do they?
        // Let's just fix users first.
        
        await client.query('COMMIT');
        console.log("=== RLS DEFECTS FIXED ===");

    } catch (e) {
        await client.query('ROLLBACK');
        console.error("FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}

fixRLS();
