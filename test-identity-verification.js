require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');

async function testIdentityVerification() {
    console.log("=== ENTERPRISE IDENTITY VERIFICATION TEST ===");

    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    
    // Set up database schema
    await pool.query(`
        ALTER TABLE organizations ADD COLUMN IF NOT EXISTS slug text UNIQUE;
        ALTER TABLE organizations ADD COLUMN IF NOT EXISTS domain text;
        ALTER TABLE organizations ADD COLUMN IF NOT EXISTS logo_url text;
        ALTER TABLE organizations ADD COLUMN IF NOT EXISTS owner_id uuid;
        ALTER TABLE organizations ADD COLUMN IF NOT EXISTS max_seats integer DEFAULT 10 NOT NULL;

        CREATE TABLE IF NOT EXISTS audit_trail (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            candidate_id uuid,
            candidate_email text,
            organization_id uuid,
            room_id uuid,
            invite_id uuid,
            action text NOT NULL,
            metadata jsonb,
            ip_address text,
            user_agent text,
            created_at timestamp DEFAULT now() NOT NULL
        );
        CREATE TABLE IF NOT EXISTS candidate_invitations (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            organization_id uuid NOT NULL,
            room_id uuid NOT NULL,
            candidate_email text NOT NULL,
            candidate_name text NOT NULL,
            token text NOT NULL UNIQUE,
            status text DEFAULT 'pending' NOT NULL,
            created_at timestamp DEFAULT now() NOT NULL,
            expires_at timestamp
        );
    `);

    // Mock org and room
    let orgRes = await pool.query('SELECT id FROM organizations LIMIT 1');
    if (orgRes.rowCount === 0) {
        orgRes = await pool.query("INSERT INTO organizations (name) VALUES ('Test Org') RETURNING id");
    }
    const organizationId = orgRes.rows[0].id;

    let roomRes = await pool.query('SELECT id FROM interview_rooms LIMIT 1');
    if (roomRes.rowCount === 0) {
        let userRes = await pool.query('SELECT id FROM users LIMIT 1');
        if (userRes.rowCount === 0) {
            userRes = await pool.query("INSERT INTO users (id, email, role) VALUES (gen_random_uuid(), 'test@example.com', 'recruiter') RETURNING id");
        }
        let recruiterRes = await pool.query('SELECT id FROM recruiters LIMIT 1');
        if (recruiterRes.rowCount === 0) {
            recruiterRes = await pool.query("INSERT INTO recruiters (id) VALUES ($1) RETURNING id", [userRes.rows[0].id]);
        }
        roomRes = await pool.query("INSERT INTO interview_rooms (organization_id, created_by, name, room_code) VALUES ($1, $2, 'Test Room', 'TEST12') RETURNING id", [organizationId, recruiterRes.rows[0].id]);
    }
    const roomId = roomRes.rows[0].id;

    const candidateEmail = "alex.chen@example.com";
    const candidateName = "Alexander Chen";
    const hackerEmail = "hacker@evil.com";

    console.log("\n--- PART 1: RECRUITER CREATES INVITE ---");
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    
    let inviteId;
    try {
        const insertRes = await pool.query(
            `INSERT INTO candidate_invitations (organization_id, room_id, candidate_email, candidate_name, token, status, expires_at) 
             VALUES ($1, $2, $3, $4, $5, 'pending', $6) RETURNING id`,
            [organizationId, roomId, candidateEmail, candidateName, token, expiresAt]
        );
        inviteId = insertRes.rows[0].id;
        
        await pool.query(
            `INSERT INTO audit_trail (candidate_email, organization_id, room_id, invite_id, action, metadata) 
             VALUES ($1, $2, $3, $4, 'invite_created', $5)`,
            [candidateEmail, organizationId, roomId, inviteId, JSON.stringify({ message: "Recruiter generated single-use invite token" })]
        );
        console.log({ success: true, inviteToken: token, inviteUrl: `https://platform.interviewai.com/join?token=\${token}` });
    } catch (e) {
        console.error("Invite Creation failed:", e.message);
        process.exit(1);
    }

    async function verifyInvite(t, email) {
        const invRes = await pool.query(`SELECT * FROM candidate_invitations WHERE token = $1`, [t]);
        if (invRes.rowCount === 0) return { error: "Invalid token", status: 401 };
        
        const invite = invRes.rows[0];
        if (new Date(invite.expires_at) < new Date()) {
            await pool.query(`UPDATE candidate_invitations SET status = 'expired' WHERE id = $1`, [invite.id]);
            return { error: "Token has expired", status: 401 };
        }
        
        if (invite.status === 'revoked') return { error: "Invite has been revoked", status: 403 };
        if (invite.status === 'accepted') return { error: "Invite has already been accepted. Please log in directly.", status: 403 };
        
        if (invite.candidate_email.toLowerCase() !== email.toLowerCase()) {
            return { error: "Email mismatch. You must log in with the invited email address.", status: 403 };
        }
        
        await pool.query(`UPDATE candidate_invitations SET status = 'accepted' WHERE id = $1`, [invite.id]);
        
        await pool.query(
            `INSERT INTO audit_trail (candidate_email, organization_id, room_id, invite_id, action, metadata) 
             VALUES ($1, $2, $3, $4, 'candidate_verified', $5)`,
            [invite.candidate_email, invite.organization_id, invite.room_id, invite.id, JSON.stringify({ message: "Candidate successfully bound invite to verified email" })]
        );
        
        return { success: true, invite: { id: invite.id, candidateName: invite.candidate_name, candidateEmail: invite.candidate_email } };
    }

    console.log("\n--- PART 2: UNAUTHORIZED USER ATTEMPTS TO REDEEM ---");
    const hackData = await verifyInvite(token, hackerEmail);
    console.log("Hacker Result:", hackData);

    console.log("\n--- PART 3: VERIFIED CANDIDATE ATTEMPTS TO REDEEM ---");
    const validData = await verifyInvite(token, candidateEmail);
    console.log("Candidate Result:", validData);

    console.log("\n--- PART 4: REPLAY ATTACK PREVENTION (SINGLE USE) ---");
    const replayData = await verifyInvite(token, candidateEmail);
    console.log("Replay Result:", replayData);

    console.log("\n=== VALIDATION COMPLETE ===");
    await pool.end();
}

testIdentityVerification().catch(console.error);
