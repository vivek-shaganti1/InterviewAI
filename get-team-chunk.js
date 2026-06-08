const fs = require('fs');
const content = fs.readFileSync('./app/enterprise/settings/profile/page.tsx', 'utf8');
const lines = content.split('\n');
const startIndex = lines.findIndex(l => l.includes('TAB: TEAM'));
console.log(lines.slice(startIndex, startIndex + 30).join('\n'));
