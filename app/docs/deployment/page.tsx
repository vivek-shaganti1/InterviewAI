const REQUIRED = [
  ["NEXT_PUBLIC_SUPABASE_URL", "Supabase project URL."],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", "Publishable key (sb_publishable_… on new projects). Safe to expose."],
  ["SUPABASE_SERVICE_ROLE_KEY", "Server-only. Never expose to the browser."],
  ["DATABASE_URL", "Postgres connection string used by Drizzle."],
  ["GROQ_API_KEY", "Inference. Absent in production, the app refuses to serve AI results rather than faking them."],
  ["RESEND_API_KEY", "Transactional email. Absent, sends fail loudly instead of silently."],
  ["NEXT_PUBLIC_APP_URL", "Canonical origin. Used to validate post-login redirects."],
  ["UPSTASH_REDIS_REST_URL", "Rate limiting. Absent in production, every LLM endpoint returns 503 by design."],
  ["UPSTASH_REDIS_REST_TOKEN", "Paired with the URL above."],
];

export default function DeploymentPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-10">
      <header>
        <h1 className="text-4xl font-bold tracking-tight text-[#00ff87]">Deployment</h1>
        <p className="mt-4 text-lg text-gray-400">
          What has to be in place before a deploy serves real traffic.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Required environment variables</h2>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.04] text-xs uppercase tracking-widest text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Variable</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {REQUIRED.map(([key, purpose]) => (
                <tr key={key}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#00ff87]">{key}</td>
                  <td className="px-4 py-3 text-gray-400">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Fail-closed behaviour</h2>
        <p className="text-gray-400 leading-relaxed">
          Missing configuration degrades loudly, not silently. Without a rate-limit backend the
          protected endpoints return 503 rather than running uncapped LLM spend. Without an
          inference key production refuses to start a session rather than returning fabricated
          evaluations. A resume that cannot be parsed returns 502 rather than inventing a profile.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Email DNS</h2>
        <p className="text-gray-400 leading-relaxed">
          The sending domain needs DKIM, an SPF record on the bounce subdomain, and a DMARC policy.
          A policy of <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-gray-300">p=none</code> publishes
          no enforcement — move to <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-gray-300">p=quarantine</code> with
          an <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-gray-300">rua</code> address once alignment is confirmed.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold text-white">Auth redirect URLs</h2>
        <p className="text-gray-400 leading-relaxed">
          The Supabase project&apos;s Site URL and Redirect URLs must include the production origin and
          <code className="mx-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-gray-300">/auth/callback</code>.
          OAuth sign-in fails at the final redirect if these do not match the deployed domain exactly.
        </p>
      </section>
    </div>
  );
}
