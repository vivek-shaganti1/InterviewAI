import 'dotenv/config';
import { db } from './lib/db/adapters/postgres.js';
import { candidateInvitations, interviewRooms, organizations } from './lib/db/schema.js';

async function test() {
    console.log("DB", process.env.DATABASE_URL);
    const rooms = await db.select().from(interviewRooms).limit(1);
    console.log("Rooms:", rooms);
    process.exit(0);
}
test();
