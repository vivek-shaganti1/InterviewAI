const { execSync } = require('child_process');
require('dotenv').config({ path: '.env.local' });

try {
  console.log("Pushing schema...");
  const output = execSync('npx drizzle-kit push', { stdio: 'inherit', env: process.env });
  console.log("Schema pushed successfully.");
} catch (e) {
  console.error("Error pushing schema", e);
}
