import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function verify() {
    const client = await pool.connect();
    try {
        const c1 = await client.query('SELECT COUNT(*) FROM candidates');
        const c2 = await client.query('SELECT COUNT(*) FROM interview_sessions');
        const c3 = await client.query('SELECT COUNT(*) FROM evaluation_reports');
        const c4 = await client.query('SELECT COUNT(*) FROM coding_reviews');
        const c5 = await client.query('SELECT COUNT(*) FROM hiring_decisions');
        
        console.log(`candidates: ${c1.rows[0].count}`);
        console.log(`interview_sessions: ${c2.rows[0].count}`);
        console.log(`evaluation_reports: ${c3.rows[0].count}`);
        console.log(`coding_reviews: ${c4.rows[0].count}`);
        console.log(`hiring_decisions: ${c5.rows[0].count}`);

        // Wipe them out to start clean!
        console.log("Wiping test candidates and interviews...");
        await client.query('DELETE FROM hiring_decisions');
        await client.query('DELETE FROM coding_reviews');
        await client.query('DELETE FROM evaluation_reports');
        await client.query('DELETE FROM behavioral_telemetry');
        await client.query('DELETE FROM saved_reports');
        await client.query('DELETE FROM replay_events');
        await client.query('DELETE FROM session_recordings');
        await client.query('DELETE FROM interview_sessions');
        await client.query('DELETE FROM room_candidates');
        await client.query('DELETE FROM candidate_invitations');
        await client.query('DELETE FROM candidates');
        console.log("Clean slate established.");
    } catch (e) {
        console.error(e);
    } finally {
        client.release();
        process.exit(0);
    }
}
verify();
