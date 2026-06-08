import postgres from "postgres";

const directUrl = "postgresql://postgres:EcsDMTYxPcq0q9p8@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres";

async function main() {
  const sql = postgres(directUrl, { ssl: 'require' });
  try {
    console.log("Creating storage buckets...");
    
    // Create avatars bucket if missing
    await sql`
      INSERT INTO storage.buckets (id, name, public) 
      VALUES ('avatars', 'avatars', true) 
      ON CONFLICT (id) DO NOTHING;
    `;
    
    // Create logos bucket if missing
    await sql`
      INSERT INTO storage.buckets (id, name, public) 
      VALUES ('logos', 'logos', true) 
      ON CONFLICT (id) DO NOTHING;
    `;
    
    // Setup basic RLS for storage.objects for public viewing
    await sql`
      create policy "Public Access" on storage.objects for select using ( bucket_id = 'avatars' or bucket_id = 'logos' );
    `.catch(e => {
        // Policy might already exist, ignore if it's a duplicate object error
        if (!e.message.includes("already exists")) {
            console.error("Policy error:", e);
        }
    });

    console.log("Buckets created and configured successfully!");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await sql.end();
  }
}
main();
