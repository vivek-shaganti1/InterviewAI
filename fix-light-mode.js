const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'components/features-showcase');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.tsx'));

const replacements = [
  { from: /\btext-white\b(?![\/-])/g, to: 'dark:text-white text-black' },
  { from: /\btext-white\/80\b/g, to: 'dark:text-white/80 text-black/80' },
  { from: /\btext-white\/50\b/g, to: 'dark:text-white/50 text-black/50' },
  { from: /\bbg-black\/40\b/g, to: 'dark:bg-black/40 bg-black/5' },
  { from: /\bbg-black\/60\b/g, to: 'dark:bg-black/60 bg-black/5' },
  { from: /\bbg-\[\#0a0a0c\]\b/g, to: 'dark:bg-[#0a0a0c] bg-white' },
  { from: /\bbg-\[\#0a0a0a\]\b/g, to: 'dark:bg-[#0a0a0a] bg-white' },
  { from: /\bbg-\[\#111\]\b/g, to: 'dark:bg-[#111] bg-gray-50' },
  { from: /\bborder-white\/5\b/g, to: 'dark:border-white/5 border-black/5' },
  { from: /\bborder-white\/10\b/g, to: 'dark:border-white/10 border-black/10' },
  { from: /\bborder-white\/20\b/g, to: 'dark:border-white/20 border-black/20' },
  { from: /\bborder-white\/40\b/g, to: 'dark:border-white/40 border-black/40' },
  { from: /\bbg-white\/5\b/g, to: 'dark:bg-white/5 bg-black/5' },
  { from: /\bbg-white\/10\b/g, to: 'dark:bg-white/10 bg-black/10' },
  { from: /\bborder-white\b(?![\/-])/g, to: 'dark:border-white border-black' },
  { from: /\bbg-black\b(?![\/-])/g, to: 'dark:bg-black bg-white' },
];

for (const file of files) {
  const filePath = path.join(dir, file);
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  for (const r of replacements) {
    content = content.replace(r.from, r.to);
  }

  if (content !== original) {
    fs.writeFileSync(filePath, content);
    console.log(`Updated ${file}`);
  }
}
