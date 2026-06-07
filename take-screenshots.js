const puppeteer = require('puppeteer');
const fs = require('fs');

async function run() {
  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  console.log('Navigating to /features...');
  await page.goto('http://localhost:3001/features', { waitUntil: 'networkidle2' });

  // Wait for initial animations
  await new Promise(r => setTimeout(r, 2000));
  
  const destDir = '/Users/vivekshaganti/.gemini/antigravity/brain/bdbd1b5c-ddec-4f26-8604-16b1c4028057/';
  
  // 1. Agent Network
  console.log('Taking Agent Network screenshot...');
  await page.screenshot({ path: destDir + 'screenshot-agent-network.png', clip: { x: 0, y: 150, width: 1440, height: 800 } });

  // Scroll down to Live Telemetry
  await page.evaluate(() => window.scrollBy(0, 1800));
  await new Promise(r => setTimeout(r, 1500));
  console.log('Taking Live Telemetry screenshot...');
  await page.screenshot({ path: destDir + 'screenshot-live-telemetry.png', clip: { x: 0, y: 1600, width: 1440, height: 700 } });

  // Scroll down to Replay Timeline
  await page.evaluate(() => window.scrollBy(0, 700));
  await new Promise(r => setTimeout(r, 1500));
  console.log('Taking Replay Timeline screenshot...');
  await page.screenshot({ path: destDir + 'screenshot-replay-timeline.png', clip: { x: 0, y: 2200, width: 1440, height: 700 } });

  // Scroll down to Recruiter Dashboard
  await page.evaluate(() => window.scrollBy(0, 1000));
  await new Promise(r => setTimeout(r, 1500));
  console.log('Taking Recruiter Dashboard screenshot...');
  await page.screenshot({ path: destDir + 'screenshot-recruiter-dashboard.png', clip: { x: 0, y: 3000, width: 1440, height: 800 } });

  await browser.close();
  console.log('Done.');
}
run();
