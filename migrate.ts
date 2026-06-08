import postgres from "postgres";
import "dotenv/config";

async function main() {
  const sql = postgres(process.env.DATABASE_URL || "", { ssl: 'require' });
  try {
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS job_title text, ADD COLUMN IF NOT EXISTS bio text, ADD COLUMN IF NOT EXISTS linkedin text, ADD COLUMN IF NOT EXISTS phone_number text;`;
    await sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS website text, ADD COLUMN IF NOT EXISTS industry text, ADD COLUMN IF NOT EXISTS company_size text, ADD COLUMN IF NOT EXISTS description text, ADD COLUMN IF NOT EXISTS brand_color text DEFAULT '#00FF87', ADD COLUMN IF NOT EXISTS ai_configuration jsonb DEFAULT '{"difficulty": "Medium", "strictness": 50, "antiCheat": "High", "weights": {"technical": 50, "communication": 25, "architecture": 25}}'::jsonb;`;
    console.log("Migration successful!");
  } catch (err) {
    console.error(err);
  } finally {
    await sql.end();
  }
}
main();
