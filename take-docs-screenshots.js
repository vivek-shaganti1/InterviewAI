const puppeteer = require('puppeteer');
const fs = require('fs');

async function run() {
  const browser = await puppeteer.launch({ headless: "new" });
  
  const destDir = '/Users/vivekshaganti/.gemini/antigravity/brain/bdbd1b5c-ddec-4f26-8604-16b1c4028057/';
  
  const modes = [
    { name: 'dark', colorScheme: 'dark' },
    { name: 'light', colorScheme: 'light' }
  ];
  
  const viewports = [
    { name: 'desktop', width: 1440, height: 900, isMobile: false },
    { name: 'mobile', width: 375, height: 812, isMobile: true }
  ];

  for (const mode of modes) {
    for (const viewport of viewports) {
      const page = await browser.newPage();
      await page.setViewport({ width: viewport.width, height: viewport.height, isMobile: viewport.isMobile });
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: mode.colorScheme }]);
      
      console.log(`Navigating to /features [${mode.name} - ${viewport.name}]...`);
      await page.goto('http://localhost:3001/features', { waitUntil: 'networkidle2' });
      await new Promise(r => setTimeout(r, 2000));
      
      // Capture full page screenshot
      const filename = `features-${mode.name}-${viewport.name}.png`;
      await page.screenshot({ path: destDir + filename, fullPage: true });
      console.log(`Saved ${filename}`);
      
      await page.close();
    }
  }

  await browser.close();
  console.log('Screenshots complete.');
}
run();
