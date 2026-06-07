const fs = require('fs');
const path = require('path');

const files = [
  'app/api/evaluate/route.ts',
  'app/api/evaluation/code/route.ts',
  'app/api/evaluation/coding-round/route.ts',
  'app/api/evaluation/decision/route.ts',
  'app/api/evaluation/suspicion/route.ts',
  'app/api/generate/code-question/route.ts',
  'app/api/generate/route.ts',
  'lib/agents/evaluators.ts',
  'lib/evaluation/engine.ts',
  'lib/job-intelligence/engine.ts',
  'lib/memory/engine.ts',
  'lib/orchestration/questionGraph.ts',
  'lib/reporting/engine.ts',
  'lib/resume/engine.ts'
];

files.forEach(f => {
  const fullPath = path.join('/Users/vivekshaganti/Desktop/Projects/ai-interview-prep', f);
  if (fs.existsSync(fullPath)) {
    let content = fs.readFileSync(fullPath, 'utf8');
    const original = 'apiKey: process.env.GROQ_API_KEY';
    const replacement = 'apiKey: process.env.GROQ_API_KEY || "gsk_dummy_key_for_build"';
    if (content.includes(original) && !content.includes(replacement)) {
      content = content.replace(original, replacement);
      fs.writeFileSync(fullPath, content, 'utf8');
      console.log(`Updated: ${f}`);
    } else {
      console.log(`Skipped or already done: ${f}`);
    }
  } else {
    console.log(`File not found: ${f}`);
  }
});
