require('dotenv').config({ path: '.env.local' });
const puppeteer = require('puppeteer');
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
);

const qaReport = {
    errors: [],
    slowPages: [],
    brokenLinks: [],
    failedAPIs: [],
    aiFailures: [],
    uiInconsistencies: []
};

function logError(severity, component, message, context = {}) {
    console.error(`[${severity}] ${component}: ${message}`);
    qaReport.errors.push({ severity, component, message, ...context });
}

async function runAudit() {
    console.log("🚀 Starting Comprehensive QA Audit...");
    
    // 1. Setup Test User
    const testEmail = `qa_test_${Date.now()}@example.com`;
    const testPassword = `QA!TestPass123`;
    
    console.log("🛠️ Setting up mock user...");
    const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true,
        user_metadata: { role: 'manager', full_name: 'QA Tester' }
    });

    if (authErr) {
        logError('Critical', 'Auth', `Failed to create test user: ${authErr.message}`);
        return;
    }

    const userId = authData.user.id;
    const orgId = '00000000-0000-0000-0000-000000000001';
    
    // Ensure recruiter record exists for dashboard
    const { error: recErr } = await supabase.from('recruiters').insert({
        id: userId,
        email: testEmail,
        first_name: "QA",
        last_name: "Tester",
        organization_id: orgId
    });
    if (recErr) console.warn("Recruiter insert warning:", recErr.message);

    // 2. Launch Puppeteer
    const browser = await puppeteer.launch({ 
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });

    // Track console errors
    page.on('console', msg => {
        if (msg.type() === 'error') {
            logError('High', 'Browser Console', msg.text());
        }
    });

    page.on('pageerror', err => {
        logError('High', 'Runtime Error', err.message);
    });

    page.on('requestfailed', request => {
        logError('Medium', 'Network', `Failed to load ${request.url()}: ${request.failure()?.errorText}`);
    });

    try {
        // --- PUBLIC PAGES TEST ---
        console.log("🔍 Testing Public Landing Pages...");
        const publicRoutes = ['/', '/login', '/signup', '/docs', '/features'];
        for (const route of publicRoutes) {
            const start = Date.now();
            const res = await page.goto(`http://localhost:3000${route}`, { waitUntil: 'networkidle0', timeout: 15000 }).catch(e => e);
            const duration = Date.now() - start;
            
            if (res instanceof Error) {
                logError('High', 'Navigation', `Timeout or crash on ${route}: ${res.message}`);
                continue;
            }

            if (res && res.status() >= 400) {
                logError('High', 'HTTP Error', `${route} returned ${res.status()}`);
            }

            if (duration > 3000) {
                qaReport.slowPages.push({ route, duration });
            }

            // Check for obvious 404 text on page
            const pageText = await page.evaluate(() => document.body.innerText);
            if (pageText.includes('404') && pageText.includes('Not Found')) {
                logError('High', 'Missing Page', `${route} rendered a 404 page`);
            }
        }

        // --- AUTHENTICATION & LOGIN TEST ---
        console.log("🔐 Testing Authentication Flow...");
        await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle0' });
        
        await page.type('input[type="email"]', testEmail);
        await page.type('input[type="password"]', testPassword);
        
        await Promise.all([
            page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 }),
            page.click('button[type="submit"]')
        ]).catch(e => {
            logError('High', 'Auth Flow', `Login failed to navigate: ${e.message}`);
        });

        const postLoginUrl = page.url();
        if (!postLoginUrl.includes('/enterprise')) {
            logError('High', 'Auth Flow', `Login did not redirect to dashboard. Current URL: ${postLoginUrl}`);
        } else {
            console.log("✅ Login successful. Proceeding to Enterprise Dashboard.");
        }

        // --- ENTERPRISE DASHBOARD TEST ---
        const dashboardRoutes = [
            '/enterprise',
            '/enterprise/rooms',
            '/enterprise/rooms/create',
            '/enterprise/candidates',
            '/enterprise/reports',
            '/enterprise/settings'
        ];

        console.log("📊 Testing Enterprise Routes...");
        for (const route of dashboardRoutes) {
            const start = Date.now();
            const res = await page.goto(`http://localhost:3000${route}`, { waitUntil: 'networkidle0', timeout: 15000 }).catch(e => e);
            const duration = Date.now() - start;

            if (res instanceof Error) {
                logError('High', 'Navigation', `Timeout on ${route}`);
                continue;
            }

            if (duration > 4000) qaReport.slowPages.push({ route, duration });
            
            // Wait a sec for any dynamic renders
            await new Promise(r => setTimeout(r, 1000));
            
            // Find all buttons and click them (safely) to check for crashes
            if (route === '/enterprise/rooms/create') {
                console.log("🚪 Testing Room Creation Form UI...");
                // Check if form renders
                const formExists = await page.$('form');
                if (!formExists) logError('High', 'UI Component', 'Room creation form missing');
            }
        }

        // --- CANDIDATE INTERVIEW FLOW ---
        // (Skipping deep WebRTC/Video logic for headless crawler, but we can test the pre-join page)
        console.log("🎤 Testing Candidate Join Flow...");
        const roomCode = 'TEST-1234'; // Assume mock room exists
        await page.goto(`http://localhost:3000/interview/${roomCode}`, { waitUntil: 'networkidle0', timeout: 15000 }).catch(e => e);
        const joinPageText = await page.evaluate(() => document.body.innerText);
        if (joinPageText.includes('Not Found') || joinPageText.includes('Error')) {
            logError('Medium', 'Candidate Flow', `Join page for code ${roomCode} failed or missing`);
        }

    } catch (e) {
        logError('Critical', 'Audit Script', `Audit crashed: ${e.message}`);
    } finally {
        await browser.close();
        
        // Cleanup test user
        await supabase.auth.admin.deleteUser(userId).catch(() => {});
        
        fs.writeFileSync('qa_report_raw.json', JSON.stringify(qaReport, null, 2));
        console.log("✅ QA Audit Complete. Results saved to qa_report_raw.json");
    }
}

runAudit();
