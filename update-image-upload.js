const fs = require('fs');
const path = './components/ui/ImageUpload.tsx';
let content = fs.readFileSync(path, 'utf8');

// Replace standard dark background
content = content.replace(
  /className="relative group cursor-pointer w-32 h-32 rounded-3xl bg-brand-fg\/\[0\.02\] dark:bg-white\/\[0\.02\] border border-brand-fg\/10 dark:border-white\/10 flex flex-col items-center justify-center overflow-hidden transition-all hover:border-accent-green hover:shadow-\[0_0_20px_rgba\(0,255,135,0\.15\)\]"/g,
  'className="relative group cursor-pointer w-32 h-32 rounded-2xl bg-white dark:bg-[#1A1A1A] border-2 border-dashed border-[#D1D5DB] dark:border-[#333333] flex flex-col items-center justify-center overflow-hidden transition-all hover:border-[#00FF87] hover:bg-[#F8FAFC] dark:hover:bg-[#111111]"'
);

content = content.replace(
  /<label className="text-\[11px\] font-bold uppercase tracking-widest text-brand-fg\/50 ml-1">{label}<\/label>/g,
  '{label && <label className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 dark:text-zinc-400 ml-1">{label}</label>}'
);

content = content.replace(
  /className="w-6 h-6 text-brand-fg\/40 group-hover:text-accent-green mb-2 transition-colors"/g,
  'className="w-6 h-6 text-zinc-400 group-hover:text-[#00FF87] mb-2 transition-colors"'
);

content = content.replace(
  /className="text-xs font-semibold text-brand-fg\/50 group-hover:text-accent-green transition-colors"/g,
  'className="text-xs font-semibold text-zinc-500 group-hover:text-[#00FF87] transition-colors"'
);

// Save buttons in crop modal
content = content.replace(
  /className="px-6 py-2 bg-accent-green text-black rounded-xl text-sm font-bold shadow-\[0_0_15px_rgba\(0,255,135,0\.3\)\] hover:scale-105 transition-all flex items-center gap-2"/g,
  'className="px-6 py-2 bg-[#00D26A] hover:bg-[#00B95D] text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2"'
);

fs.writeFileSync(path, content);
console.log("Image Upload updated.");
