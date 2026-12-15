// Fails if a tracked file looks like it holds a real credential. Prints the
// file and line only, never the value.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";

const PATTERNS = [
  ["database URL with a password", /postgres(?:ql)?:\/\/[^\s:"'`]+:([^\s@"'`]+)@/],
  ["Groq key", /gsk_[A-Za-z0-9]{20,}/],
  ["OpenAI key", /sk-[A-Za-z0-9_-]{20,}/],
  ["Resend key", /re_[A-Za-z0-9]{6,}_[A-Za-z0-9]{12,}/],
  ["Supabase token", /sb(?:p|_secret)_[A-Za-z0-9_-]{20,}/],
  ["JWT", /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{20,}\./],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
// Documentation placeholders, not passwords.
const PLACEHOLDER = /^(?:ci|postgres|password|pass|user|\*+|x+|<.*|\[.*|\$\{?.*|your.*)$/i;

let found = 0;
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
for (const file of files) {
  if (!existsSync(file) || statSync(file).size > 2_000_000) continue;
  const text = readFileSync(file, "utf8");
  if (text.includes("\0")) continue; // binary
  text.split("\n").forEach((line, i) => {
    for (const [name, re] of PATTERNS) {
      const m = re.exec(line);
      if (m && !(m[1] && PLACEHOLDER.test(m[1]))) {
        console.error(`${file}:${i + 1}: possible ${name}`);
        found++;
      }
    }
  });
}
if (found) process.exit(1);
console.log(`No credentials found in ${files.length} tracked files.`);
