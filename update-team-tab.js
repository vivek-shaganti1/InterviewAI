const fs = require('fs');
let content = fs.readFileSync('./app/enterprise/settings/profile/page.tsx', 'utf8');

if (!content.includes('import { TeamTab }')) {
  content = content.replace(
    'import { ImageUpload } from "@/components/ui/ImageUpload";',
    'import { ImageUpload } from "@/components/ui/ImageUpload";\nimport { TeamTab } from "./TeamTab";'
  );
}

const oldTeamChunk = `{activeTab === "team" && (
                <div className="space-y-8 relative z-10 text-center py-12">
                  <Users size={48} className="mx-auto text-brand-fg/20 mb-4" />
                  <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">Organization Management</h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
                    Role-based access control and team member management has been moved to the dedicated Enterprise Admin dashboard.
                  </p>
                  <Link href="/enterprise/team" className="mt-6 inline-block px-6 py-2 bg-brand-fg/5 dark:bg-white/5 border border-brand-fg/10 dark:border-[#E2E8F0] dark:border-[#333333] rounded-xl text-sm font-semibold hover:bg-brand-fg/10 dark:hover:bg-white/10 transition-colors">
                    Go to Team Dashboard
                  </Link>
                </div>
              )}`;

content = content.replace(oldTeamChunk, `{activeTab === "team" && <TeamTab />}`);
fs.writeFileSync('./app/enterprise/settings/profile/page.tsx', content);
console.log("Team Tab updated.");
