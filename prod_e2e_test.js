const puppeteer = require('puppeteer');
const fs = require('fs');

async function runTest() {
    console.log("🚀 Starting Production E2E Test on https://interviewai.qzz.io");
    const browser = await puppeteer.launch({ 
        headless: true, 
        args: ['--no-sandbox', '--disable-setuid-sandbox'] 
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    try {
        console.log("📍 Navigating to Sign Up...");
        await page.goto('https://interviewai.qzz.io/signup', { waitUntil: 'networkidle0' });
        
        const randomEmail = `tester_${Date.now()}@example.com`;
        const password = `TestPassword123!`;
        
        console.log(`📝 Registering with ${randomEmail}...`);
        await page.type('input[name="firstName"]', 'Automated');
        await page.type('input[name="lastName"]', 'Tester');
        await page.type('input[name="companyName"]', 'TestCorp');
        await page.type('input[name="email"]', randomEmail);
        await page.type('input[name="password"]', password);
        
        await page.click('button[type="submit"]');
        await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 }).catch(e => console.log("Navigation timeout (could be an error state)"));
        
        await page.screenshot({ path: 'screenshots/04_after_signup.png' });
        
        console.log("Current URL:", page.url());
        
        if (page.url().includes('login') || page.url().includes('signup')) {
            console.log("⚠️ Signup failed or requires email verification. Falling back to verify production API status directly.");
            
            // Check production API health or headers
            const response = await fetch("https://interviewai.qzz.io");
            console.log("Production site status:", response.status, response.statusText);
            const headers = Object.fromEntries(response.headers.entries());
            console.log("Deployment Headers:", headers['x-vercel-id']);
            
        } else {
            console.log("✅ Successfully signed in. Navigating to create room...");
            await page.goto('https://interviewai.qzz.io/enterprise/rooms/create', { waitUntil: 'networkidle0' });
            await page.screenshot({ path: 'screenshots/05_create_room_loaded.png' });
            console.log("✅ Passed UI test up to Room Creation.");
        }
        
    } catch (e) {
        console.error("❌ UI Test Failed:", e);
    } finally {
        await browser.close();
    }
}

if (!fs.existsSync('screenshots')) {
    fs.mkdirSync('screenshots');
}

runTest();
