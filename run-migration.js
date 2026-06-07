import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
    console.log("=== EXECUTING CLEANUP AND REPAIR ===");
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        console.log("1. Deleting mock test candidates, sessions, and reports...");
        await client.query(`DELETE FROM saved_reports WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'))`);
        await client.query(`DELETE FROM hiring_decisions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);
        await client.query(`DELETE FROM coding_reviews WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'))`);
        await client.query(`DELETE FROM evaluation_reports WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'))`);
        await client.query(`DELETE FROM behavioral_telemetry WHERE session_id IN (SELECT id FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp'))`);
        await client.query(`DELETE FROM interview_sessions WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);
        await client.query(`DELETE FROM interview_rooms WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);
        await client.query(`DELETE FROM organization_members WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);
        await client.query(`DELETE FROM candidate_invitations WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);

        console.log("2. Deleting mock users/recruiters...");
        await client.query(`DELETE FROM recruiters WHERE id IN (SELECT id FROM users WHERE email LIKE 'recruiter%@acme.com')`);
        await client.query(`DELETE FROM candidates WHERE organization_id IN (SELECT id FROM organizations WHERE name != 'Acme AI Corp')`);
        await client.query(`DELETE FROM users WHERE email LIKE 'recruiter%@acme.com'`);

        console.log("3. Deleting mock organizations...");
        await client.query(`DELETE FROM organizations WHERE name != 'Acme AI Corp'`);

        console.log("4. Creating missing recruiter records...");
        await client.query(`
            INSERT INTO recruiters (id)
            SELECT id FROM users WHERE role = 'recruiter'
            ON CONFLICT (id) DO NOTHING
        `);

        console.log("5. Linking primary real organization to the real user...");
        await client.query(`
            UPDATE organizations 
            SET owner_id = (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com')
            WHERE name = 'Acme AI Corp'
        `);

        console.log("6. Updating users table with the correct organization_id...");
        await client.query(`
            UPDATE users 
            SET organization_id = (SELECT id FROM organizations WHERE name = 'Acme AI Corp' LIMIT 1)
            WHERE email = 'vivekshaganti@gmail.com'
        `);

        console.log("7. Creating the organization_members ownership record...");
        await client.query(`
            INSERT INTO organization_members (organization_id, user_id, role, permissions)
            SELECT 
                (SELECT id FROM organizations WHERE name = 'Acme AI Corp' LIMIT 1),
                (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com'),
                'owner',
                '["manage_team", "view_reports", "create_rooms"]'::jsonb
            WHERE NOT EXISTS (
                SELECT 1 FROM organization_members 
                WHERE user_id = (SELECT id FROM users WHERE email = 'vivekshaganti@gmail.com')
            )
        `);

        await client.query('COMMIT');
        console.log("=== MIGRATION COMPLETE ===");

    } catch (e) {
        await client.query('ROLLBACK');
        console.error("MIGRATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}

run();
