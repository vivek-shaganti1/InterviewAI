import postgres from "postgres";

const directUrl = "postgresql://postgres:EcsDMTYxPcq0q9p8@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres";

async function main() {
  const sql = postgres(directUrl, { ssl: 'require' });
  try {
    console.log("Migrating users table roles...");
    
    await sql`
      UPDATE users SET role = 'admin' WHERE role = 'owner';
    `;
    await sql`
      UPDATE users SET role = 'manager' WHERE role IN ('recruiter', 'viewer');
    `;
    
    console.log("Migrating organization_members table roles...");
    await sql`
      UPDATE organization_members SET role = 'admin' WHERE role IN ('owner', 'org_admin', 'super_admin');
    `;
    await sql`
      UPDATE organization_members SET role = 'manager' WHERE role IN ('recruiter', 'viewer', 'senior_recruiter', 'hiring_manager');
    `;
    
    console.log("Role migration complete!");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await sql.end();
  }
}
main();
