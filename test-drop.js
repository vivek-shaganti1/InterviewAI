require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

async function dropAndCreate() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await pool.query(`
        DROP TABLE IF EXISTS audit_trail CASCADE;
        DROP TABLE IF EXISTS candidate_invitations CASCADE;
    `);
    console.log("Dropped");
    process.exit(0);
}
dropAndCreate();
