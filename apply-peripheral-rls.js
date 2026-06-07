import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function apply() {
    console.log("=== EXECUTING FINAL RLS HARDENING ===");
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const tablesWithOrgId = [
            'interview_rooms',
            'users',
            'organization_members',
            'candidate_invitations',
            'email_logs'
        ];

        for (const table of tablesWithOrgId) {
            console.log(`Securing table (Direct Org ID): ${table}`);
            await client.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
            
            // Drop existing policies if any
            await client.query(`DROP POLICY IF EXISTS "Tenant Isolation for ${table}" ON ${table};`);
            
            await client.query(`
                CREATE POLICY "Tenant Isolation for ${table}" ON ${table}
                AS PERMISSIVE FOR ALL
                TO authenticated
                USING (
                    organization_id = current_setting('app.current_org_id', true)::uuid
                )
                WITH CHECK (
                    organization_id = current_setting('app.current_org_id', true)::uuid
                );
            `);
        }

        const tablesWithSessionId = [
            'behavioral_telemetry',
            'replay_events',
            'session_recordings',
            'saved_reports'
        ];

        for (const table of tablesWithSessionId) {
            console.log(`Securing table (Joined via Session): ${table}`);
            await client.query(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
            
            await client.query(`DROP POLICY IF EXISTS "Tenant Isolation for ${table}" ON ${table};`);
            
            await client.query(`
                CREATE POLICY "Tenant Isolation for ${table}" ON ${table}
                AS PERMISSIVE FOR ALL
                TO authenticated
                USING (
                    session_id IN (
                        SELECT id FROM interview_sessions
                        WHERE organization_id = current_setting('app.current_org_id', true)::uuid
                    )
                )
                WITH CHECK (
                    session_id IN (
                        SELECT id FROM interview_sessions
                        WHERE organization_id = current_setting('app.current_org_id', true)::uuid
                    )
                );
            `);
        }

        await client.query('COMMIT');
        console.log("=== RLS POLICIES APPLIED ===");

    } catch (e) {
        await client.query('ROLLBACK');
        console.error("FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}

apply();
