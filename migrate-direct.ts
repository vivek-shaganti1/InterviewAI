import postgres from "postgres";

const directUrl = "postgresql://postgres:EcsDMTYxPcq0q9p8@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres";

async function main() {
  const sql = postgres(directUrl, { ssl: 'require' });
  try {
    console.log("Applying users migration...");
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS job_title text, ADD COLUMN IF NOT EXISTS bio text, ADD COLUMN IF NOT EXISTS linkedin text, ADD COLUMN IF NOT EXISTS phone_number text;`;
    
    console.log("Applying organizations migration...");
    await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS website text, ADD COLUMN IF NOT EXISTS industry text, ADD COLUMN IF NOT EXISTS company_size text, ADD COLUMN IF NOT EXISTS description text, ADD COLUMN IF NOT EXISTS brand_color text DEFAULT '#00FF87', ADD COLUMN IF NOT EXISTS ai_configuration jsonb DEFAULT '{"difficulty": "Medium", "strictness": 50, "antiCheat": "High", "weights": {"technical": 50, "communication": 25, "architecture": 25}}'::jsonb;`;
    console.log("Migration successful!");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await sql.end();
  }
}
main();
