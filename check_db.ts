require('dotenv').config({ path: '.env.local' });
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function checkDb() {
    const { data: rooms, error: roomErr } = await supabase.from('interview_rooms').select('id').limit(1);
    const { data: candidates, error: candErr } = await supabase.from('candidates').select('id').limit(1);
    const { data: sessions, error: sessErr } = await supabase.from('interview_sessions').select('id').limit(1);
    
    console.log("Rooms:", rooms, roomErr);
    console.log("Candidates:", candidates, candErr);
    console.log("Sessions:", sessions, sessErr);
}
checkDb().catch(console.error);
