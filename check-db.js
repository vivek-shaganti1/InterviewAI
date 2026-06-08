require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseKey) {
  console.error("No service role key found. Trying anon key but it might fail RLS...");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  // Check public.users
  const { data: user, error } = await supabase
    .from('users')
    .select('id, email, role')
    .eq('email', 'shagantivivekgoud@gmail.com')
    .single();
    
  if (error) {
    console.error("Error fetching public.users:", error);
  } else {
    console.log("Public User Record:", user);
  }

  // Check auth.users via admin API
  if (user && user.id) {
    const { data: authUser, error: authErr } = await supabase.auth.admin.getUserById(user.id);
    if (authErr) {
      console.error("Error fetching auth.users:", authErr);
    } else {
      console.log("Auth User Metadata Role:", authUser.user.user_metadata?.role);
    }
  }
}

check();
