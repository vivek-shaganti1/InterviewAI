const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupBuckets() {
  const buckets = ['resumes', 'reports', 'replays'];
  
  for (const bucketName of buckets) {
    const { data, error } = await supabase.storage.createBucket(bucketName, {
      public: false,
      allowedMimeTypes: bucketName === 'resumes' || bucketName === 'reports' ? ['application/pdf'] : ['application/json'],
      fileSizeLimit: 10485760, // 10MB
    });
    
    if (error) {
      if (error.message.includes('already exists') || error.statusCode === '400') {
        console.log(`Bucket '${bucketName}' already exists or failed gracefully:`, error.message);
      } else {
        console.error(`Failed to create bucket '${bucketName}':`, error.message);
      }
    } else {
      console.log(`Successfully created bucket '${bucketName}'`);
    }
  }
}

setupBuckets().then(() => console.log('Done.')).catch(console.error);
