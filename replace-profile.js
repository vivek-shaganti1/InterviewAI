const fs = require('fs');
const path = './app/enterprise/settings/profile/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Container
content = content.replace(
  /className="glass-panel rounded-\[32px\] border border-brand-fg\/5 dark:border-white\/5 bg-white\/80 dark:bg-\[\#0a0a0c\]\/80 backdrop-blur-2xl p-8 md:p-10 shadow-2xl relative overflow-hidden"/g,
  'className="bg-[#FFFFFF] dark:bg-[#0A0A0A] rounded-3xl border border-[#E2E8F0] dark:border-[#222222] p-8 md:p-12 shadow-sm relative overflow-hidden"'
);

// Remove blob
content = content.replace(
  /<div className="absolute -top-40 -right-40 w-96 h-96 bg-accent-green\/5 rounded-full blur-3xl pointer-events-none" \/>/g,
  ''
);

// 2. Buttons
content = content.replace(
  /className="group relative flex items-center gap-2 bg-accent-green text-black font-bold px-8 py-3\.5 rounded-xl text-sm transition-all hover:scale-105 shadow-\[0_0_20px_rgba\(0,255,135,0\.2\)\] hover:shadow-\[0_0_30px_rgba\(0,255,135,0\.4\)\] disabled:opacity-50 disabled:hover:scale-100"/g,
  'className="group relative flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white font-bold px-8 h-12 rounded-xl text-sm transition-all shadow-sm disabled:opacity-50"'
);

// 3. Inputs
content = content.replace(
  /className="w-full bg-brand-fg\/\[0\.02\] dark:bg-white\/\[0\.02\] border border-brand-fg\/10 dark:border-white\/10 rounded-xl py-3\.5 pl-11 pr-4 text-sm font-medium focus:outline-none focus:border-accent-green\/50 focus:bg-accent-green\/5 transition-all duration-300"/g,
  'className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl h-12 pl-11 pr-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm"'
);

content = content.replace(
  /className="w-full bg-brand-fg\/\[0\.02\] dark:bg-white\/\[0\.02\] border border-brand-fg\/10 dark:border-white\/10 rounded-xl py-3\.5 px-4 text-sm font-medium focus:outline-none focus:border-accent-green\/50 focus:bg-accent-green\/5 transition-all duration-300 appearance-none"/g,
  'className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl h-12 px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm appearance-none"'
);

content = content.replace(
  /className="w-full bg-brand-fg\/\[0\.02\] dark:bg-white\/\[0\.02\] border border-brand-fg\/10 dark:border-white\/10 rounded-2xl p-4 text-sm focus:border-accent-green\/50 focus:bg-accent-green\/5 transition-all outline-none resize-none"/g,
  'className="w-full bg-white dark:bg-[#111111] border border-[#D1D5DB] dark:border-[#333333] rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#00FF87] focus:border-transparent transition-all shadow-sm outline-none resize-none"'
);

// 4. Update the Company Branding Header layout
const oldBrandingHeader = `                  <div className="flex items-center justify-between border-b border-white/5 pb-6">
                    <div>
                      <h2 className="text-xl font-bold">Company Branding</h2>
                      <p className="text-sm text-brand-fg/50 mt-1">Configure your organization's public presence.</p>
                    </div>
                    <ImageUpload label="Organization Logo" bucket="logos" value={logoUrl} onChange={setLogoUrl} aspectRatio={1} />
                  </div>`;

const newBrandingHeader = `                  <div className="border-b border-[#E2E8F0] dark:border-[#222222] pb-6 mb-8">
                    <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Company Branding</h2>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Configure your organization's public presence.</p>
                  </div>
                  <div className="bg-white dark:bg-[#111111] border border-[#E2E8F0] dark:border-[#222222] rounded-2xl p-6 flex flex-col items-start shadow-sm">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white mb-1">Organization Logo</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-6">PNG/JPG up to 5MB. This logo will appear on your candidate portals.</p>
                    <ImageUpload label="" bucket="logos" value={logoUrl} onChange={setLogoUrl} aspectRatio={1} />
                  </div>`;

content = content.replace(oldBrandingHeader, newBrandingHeader);

// 5. General borders
content = content.replace(/border-white\/5/g, 'border-[#E2E8F0] dark:border-[#222222]');
content = content.replace(/border-white\/10/g, 'border-[#E2E8F0] dark:border-[#333333]');
content = content.replace(/bg-white\/\[0\.02\]/g, 'bg-white dark:bg-[#111111]');

// 6. Typography
content = content.replace(/text-brand-fg\/50/g, 'text-zinc-500 dark:text-zinc-400');
content = content.replace(/text-xl font-bold/g, 'text-2xl font-bold text-zinc-900 dark:text-white');

fs.writeFileSync(path, content);
console.log("Replacements done.");
