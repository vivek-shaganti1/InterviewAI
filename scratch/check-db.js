const postgres = require('postgres');
require('dotenv').config({ path: '.env.local' });

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

async function run() {
    try {
        console.log("=== DB AUDIT ===");
        const users = await sql`SELECT id, email, role, organization_id FROM users`;
        console.log("All users in DB:", users);

        const orgs = await sql`SELECT id, name FROM organizations`;
        console.log("All organizations in DB:", orgs);

        const members = await sql`SELECT id, organization_id, user_id, role FROM organization_members`;
        console.log("All organization members in DB:", members);

        const allCands = await sql`SELECT id, email, full_name, organization_id FROM candidates`;
        console.log("All candidates in DB:", allCands);

        const allSessions = await sql`SELECT id, candidate_id, organization_id, status, role_applied_for, overall_score FROM interview_sessions`;
        console.log("All sessions in DB:", allSessions);

        const savedReports = await sql`SELECT id, candidate_id, organization_id, session_id FROM saved_reports`;
        console.log("All saved reports in DB:", savedReports);
    } catch(e) {
        console.error(e);
    } finally {
        await sql.end();
        process.exit(0);
    }
}
run();
