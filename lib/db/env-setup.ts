import "dotenv/config";
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = "postgresql://postgres:EcsDMTYxPcq0q9p8@db.secgfqjzzbdeyzknoaag.supabase.co:5432/postgres";
}
