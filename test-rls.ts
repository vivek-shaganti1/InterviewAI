import { Pool } from 'pg';

async function verifyRLS() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    const res = await pool.query(`
      SELECT tablename, policyname 
      FROM pg_policies 
      WHERE schemaname = 'public';
    `);
    
    console.log("Found RLS Policies:", res.rows);
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}

verifyRLS();
