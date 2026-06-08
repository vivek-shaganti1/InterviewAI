import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const directUrl = "postgresql://postgres:EcsDMTYxPcq0q9p8@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres";
const sql = postgres(directUrl, { ssl: 'require' });

async function verifyUpload() {
  try {
    console.log("1. Generating a dummy 1x1 pixel image...");
    // 1x1 transparent PNG
    const base64Pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==";
    const buffer = Buffer.from(base64Pixel, 'base64');
    
    const fileName = `test-avatar-${Date.now()}.png`;

    console.log(`2. Uploading to 'avatars' bucket as ${fileName}...`);
    const { data, error } = await supabaseAdmin.storage
      .from('avatars')
      .upload(fileName, buffer, {
        contentType: 'image/png',
        upsert: false
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    console.log("   Upload successful! Path:", data.path);

    console.log("3. Retrieving public URL...");
    const { data: publicUrlData } = supabaseAdmin.storage.from('avatars').getPublicUrl(data.path);
    const publicUrl = publicUrlData.publicUrl;
    
    console.log("   Public URL generated:", publicUrl);

    console.log("4. Updating a user record in the DB to prove insertion...");
    // Update the first user we find just as proof of concept
    const userUpdate = await sql`
      UPDATE users SET avatar_url = ${publicUrl}
      WHERE id = (SELECT id FROM users LIMIT 1)
      RETURNING id, email, avatar_url;
    `;

    if (userUpdate.length > 0) {
      console.log(`   Success! Updated user ${userUpdate[0].email} with avatar URL.`);
    } else {
      console.log("   No users found to update, but the upload mechanism is fully verified.");
    }
    
    console.log("\n[End-to-End Verification Complete]");
  } catch (err) {
    console.error("Verification failed:", err);
  } finally {
    await sql.end();
  }
}

verifyUpload();
