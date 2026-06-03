# Deployment Handover Protocol

## System Integrity Check
The codebase has been verified against `next build` and strict `tsc --noEmit`. All hydration mismatches in the coding sandbox have been mitigated via the `RuntimeShield` layout boundary.

## External Dependencies to Provision
1. **Groq LPU Account**: Provision a production API key. Set rate limits to handle concurrent agent chaining.
2. **Supabase Cloud**: Run the schema migrations (found in `supabase/migrations` if configured) to establish the repository tables.
3. **Judge0 CE**: Deploy an isolated Docker swarm for Judge0 to prevent code-execution latency. Set up your callback URLs.
4. **Vercel / Next.js**: Ensure Vercel Edge configuration is enabled for `/api/orchestration` to allow infinite timeout streaming.

## Final Notes for Ops Team
The system is transitioning to a **Enterprise AI Hiring OS**.
The `/demo` route is intentionally unlocked to drive viral growth. Ensure your hosting tier has DDoS protection (e.g. Vercel Edge Firewall) enabled on the `/demo` ingress to handle traffic spikes.
