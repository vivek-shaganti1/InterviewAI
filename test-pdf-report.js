import { createClient } from '@supabase/supabase-js';
import puppeteer from 'puppeteer';
import { Pool } from 'pg';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
    console.log("=== EXECUTIVE PDF REPORT INTEGRATION START ===");

    // 1. Get the most recent hiring decision
    const decisionRes = await pool.query(`
        SELECT h.id as decision_id, h.session_id, h.candidate_id, h.organization_id, c.full_name, r.name as org_name
        FROM hiring_decisions h
        JOIN candidates c ON h.candidate_id = c.id
        JOIN organizations r ON h.organization_id = r.id
        ORDER BY h.created_at DESC
        LIMIT 1
    `);

    if (decisionRes.rows.length === 0) {
        console.error("No hiring decisions found in DB. Run test-hiring-decision.js first.");
        process.exit(1);
    }

    const { session_id, candidate_id, organization_id, full_name, org_name } = decisionRes.rows[0];
    console.log(`[+] Found decision for Candidate: ${full_name} (${org_name}) | Session: ${session_id}`);

    // 2. Launch Puppeteer and generate PDF
    console.log(`[+] Launching headless browser to compile PDF...`);
    const browser = await puppeteer.launch({ headless: 'new' });
    const page = await browser.newPage();

    const url = `http://localhost:3000/enterprise/reports/pdf/${session_id}`;
    console.log(`[+] Navigating to: ${url}`);
    
    // Wait until network is idle to ensure all React components and fonts loaded
    await page.goto(url, { waitUntil: 'networkidle0' });

    console.log(`[+] Rendering PDF document...`);
    const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
    });

    await browser.close();
    console.log(`[+] PDF Generated successfully (${(pdfBuffer.length / 1024).toFixed(2)} KB)`);

    // 3. Upload to Supabase Bucket
    const fileName = `executive_dossier_${session_id}_${Date.now()}.pdf`;
    const filePath = `enterprise/${organization_id}/${fileName}`;
    
    console.log(`[+] Uploading PDF to Supabase storage bucket 'reports'...`);
    const { data: uploadData, error: uploadError } = await supabase
        .storage
        .from('reports')
        .upload(filePath, pdfBuffer, {
            contentType: 'application/pdf',
            upsert: false
        });

    if (uploadError) {
        console.error("[-] Failed to upload PDF:", uploadError.message);
        process.exit(1);
    }

    // 4. Save to saved_reports table
    console.log(`[+] Saving report metadata to Database (saved_reports)...`);
    
    // Ensure table exists just in case (Drizzle push issues)
    await pool.query(`
        CREATE TABLE IF NOT EXISTS saved_reports (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            candidate_id uuid NOT NULL,
            organization_id uuid NOT NULL,
            session_id uuid,
            report_path text,
            pdf_buffer text,
            metadata jsonb,
            generated_at timestamp DEFAULT now() NOT NULL
        );
    `);

    await pool.query(`
        INSERT INTO saved_reports (candidate_id, organization_id, session_id, report_path, metadata)
        VALUES ($1, $2, $3, $4, $5)
    `, [
        candidate_id,
        organization_id,
        session_id,
        filePath,
        JSON.stringify({ pdf_size_kb: pdfBuffer.length / 1024, generated_for: full_name })
    ]);

    console.log("=== EXECUTIVE PDF REPORT INTEGRATION SUCCESS ===");
    console.log(`Report Path (Private): ${filePath}`);
    
    await pool.end();
}

run().catch(err => {
    console.error("FATAL ERROR:", err);
    process.exit(1);
});
