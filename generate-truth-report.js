import { Pool } from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function audit() {
    console.log("=== PHASE 2: DATABASE AUDIT ===");

    // 1. Organizations
    const orgs = await pool.query(`
        SELECT id, name, owner_id
        FROM organizations
    `);

    // 2. Organization Members
    const members = await pool.query(`
        SELECT organization_id, count(*) as member_count
        FROM organization_members
        GROUP BY organization_id
    `);
    const memberMap = {};
    members.rows.forEach(m => memberMap[m.organization_id] = m.member_count);

    console.log("\n--- ORGANIZATIONS ---");
    for (const org of orgs.rows) {
        console.log(`ID: ${org.id} | Name: ${org.name} | Owner: ${org.owner_id || 'NULL'} | Members: ${memberMap[org.id] || 0}`);
    }

    // 3. Recruiters
    const recruiters = await pool.query(`
        SELECT r.id, u.email, u.organization_id
        FROM recruiters r
        LEFT JOIN users u ON r.id = u.id
    `);

    console.log("\n--- RECRUITERS ---");
    for (const rec of recruiters.rows) {
        console.log(`ID: ${rec.id} | Email: ${rec.email || 'NULL'} | OrgID (in users): ${rec.organization_id || 'NULL'}`);
    }

    // 4. Users
    const users = await pool.query(`
        SELECT id, email, role, organization_id
        FROM users
    `);
    console.log("\n--- USERS ---");
    for (const user of users.rows) {
        console.log(`ID: ${user.id} | Email: ${user.email} | Role: ${user.role} | OrgID: ${user.organization_id || 'NULL'}`);
    }

    process.exit(0);
}

audit().catch(console.error);
