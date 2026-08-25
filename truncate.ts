
import "dotenv/config";
import { db } from "./lib/db/adapters/postgres.ts";
import { sql } from "drizzle-orm";

async function main() {
  await db.execute(sql`DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO postgres; GRANT ALL ON SCHEMA public TO public;`);
  console.log("Recreated schema public.");
}
main();

