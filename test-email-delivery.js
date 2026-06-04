import { createClient } from '@supabase/supabase-js';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';

dotenv.config({ path: '.env.local' });

// We need to import the sendEmail function. 
// Since this is a JS script and Next.js uses TS paths, we'll hit the API endpoints instead for some steps, 
// and directly call the DB for others to simulate the background jobs.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function run() {
    console.log("=== REAL EMAIL DELIVERY WORKFLOW START ===");

    // We will simulate the flow by executing DB queries and fetching the email API if we had one,
    // but since we built `sendEmail` in TS, let's just make an HTTP POST to the invite route to trigger the first email.

    // 0. Ensure email_logs table exists
    await pool.query(`
        CREATE TABLE IF NOT EXISTS email_logs (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id uuid REFERENCES organizations(id),
            candidate_id uuid REFERENCES candidates(id),
            email_type text NOT NULL,
            recipient text NOT NULL,
            delivery_status text NOT NULL DEFAULT 'pending',
            provider_id text,
            metadata jsonb DEFAULT '{}'::jsonb,
            created_at timestamp DEFAULT now() NOT NULL,
            updated_at timestamp DEFAULT now() NOT NULL
        );
    `);
    
    // 1. Get an active organization and room
    const orgRes = await pool.query(`SELECT id, name FROM organizations LIMIT 1`);
    if (orgRes.rows.length === 0) {
        console.error("No organizations found.");
        process.exit(1);
    }
    const orgId = orgRes.rows[0].id;
    const orgName = orgRes.rows[0].name;

    const roomRes = await pool.query(`SELECT id, name FROM interview_rooms WHERE organization_id = $1 LIMIT 1`, [orgId]);
    if (roomRes.rows.length === 0) {
        console.error("No rooms found for org.");
        process.exit(1);
    }
    const roomId = roomRes.rows[0].id;
    const role = roomRes.rows[0].name;

    console.log(`[+] Using Org: ${orgName} | Room: ${role}`);

    const candidateEmail = "test-candidate-resend@example.com";
    const candidateName = "Resend Tester";

    // 2. Trigger Invite (This calls Resend internally)
    console.log(`\n[1] Recruiter creating invite (Sending Invitation Email)...`);
    const invitePayload = {
        organizationId: orgId,
        roomId: roomId,
        candidateEmail: candidateEmail,
        candidateName: candidateName
    };

    const inviteRes = await fetch("http://localhost:3000/api/auth/invite/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invitePayload)
    });

    const inviteData = await inviteRes.json();
    console.log(`    Response:`, inviteData);
    if (!inviteData.success) {
        console.error("    Failed to create invite:", inviteData.error);
    }

    // Since we can't easily run TS functions directly from this Node script without ts-node,
    // let's check the database `email_logs` to see the result.
    await new Promise(r => setTimeout(r, 2000)); // wait 2s for DB write

    const logRes = await pool.query(`SELECT * FROM email_logs WHERE recipient = $1 ORDER BY created_at DESC LIMIT 1`, [candidateEmail]);
    if (logRes.rows.length > 0) {
        const log = logRes.rows[0];
        console.log(`    DB Log: Type=${log.email_type}, Status=${log.delivery_status}, ProviderID=${log.provider_id || 'N/A'}`);
    } else {
        console.log(`    No DB log found. Ensure email_logs table was pushed to DB.`);
    }

    // 3. To validate the other steps, we'll write a quick TS script and execute it via `npx tsx` instead, 
    // because we need to call `sendEmail` directly to test Reminders, Completion, etc.
    
    console.log("\n=== WORKFLOW SIMULATION COMPLETE ===");
    console.log("Check http://localhost:3000/enterprise/emails to view the Delivery Dashboard.");
    process.exit(0);
}

run().catch(console.error);
