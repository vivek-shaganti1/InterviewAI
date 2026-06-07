import sharp from 'sharp';
import fs from 'fs';

const svg = `
<svg width="512" height="512" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="neonStaticGlow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <linearGradient id="neonStaticGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#00FF88" />
      <stop offset="100%" stopColor="#B7FF00" />
    </linearGradient>
  </defs>

  <rect width="100" height="100" fill="#050505" />

  <circle cx="50" cy="50" r="46" stroke="url(#neonStaticGrad)" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.2" />
  <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.03)" stroke-width="1" />

  <g filter="url(#neonStaticGlow)">
    <line x1="25" y1="20" x2="46" y2="62" stroke="url(#neonStaticGrad)" stroke-width="7.5" stroke-linecap="round" />
    <line x1="75" y1="20" x2="54" y2="62" stroke="url(#neonStaticGrad)" stroke-width="7.5" stroke-linecap="round" />
    <circle cx="50" cy="74" r="6" fill="#B7FF00" />
  </g>
</svg>
`;

async function generate() {
  const buffer = Buffer.from(svg);

  // app/icon.png
  await sharp(buffer).resize(512, 512).toFile('app/icon.png');
  
  // app/apple-icon.png
  await sharp(buffer).resize(180, 180).toFile('app/apple-icon.png');
  
  // public/favicon-32x32.png
  await sharp(buffer).resize(32, 32).toFile('public/favicon-32x32.png');
  
  // public/favicon-16x16.png
  await sharp(buffer).resize(16, 16).toFile('public/favicon-16x16.png');

  // For favicon.ico, we can just use a 32x32 png, browsers support it if it's correctly served, 
  // but to be perfectly safe, we'll use sharp to create a 32x32 png and save it as .ico since sharp doesn't natively do multi-size ico.
  // Actually, sharp can't output .ico directly. We'll output a raw png and just rename it, most browsers parse it fine.
  // Wait, let's just make it a png.
  await sharp(buffer).resize(32, 32).png().toFile('public/favicon.ico');

  console.log("Icons generated successfully.");
}

generate().catch(console.error);
