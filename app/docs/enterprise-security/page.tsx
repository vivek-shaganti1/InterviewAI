"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function EnterpriseSecurityPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Enterprise <span className="text-[#00ff87]">Security</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            Military-grade isolation, SOC2 Type II compliance, and robust RBAC powered by Clerk and Supabase.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-4">
              <div className="h-12 w-12 rounded-lg bg-[#00ff87]/10 flex items-center justify-center text-[#00ff87] border border-[#00ff87]/20">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              </div>
              <h3 className="text-xl font-bold">Authentication via Clerk</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                We utilize Clerk for robust B2B identity management. Support for SAML, SSO (Okta, Azure AD, Google Workspace), and MFA is built-in. Session tokens are strictly short-lived and cryptographically signed.
              </p>
            </div>

            <div className="space-y-4">
              <div className="h-12 w-12 rounded-lg bg-[#00ff87]/10 flex items-center justify-center text-[#00ff87] border border-[#00ff87]/20">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
              </div>
              <h3 className="text-xl font-bold">Execution Sandboxing</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                Candidate code is executed inside ephemeral Firecracker microVMs. Network access is disabled by default (air-gapped), process limits are enforced via cgroups, and the VM is destroyed milliseconds after the output is returned.
              </p>
            </div>

            <div className="space-y-4">
              <div className="h-12 w-12 rounded-lg bg-[#00ff87]/10 flex items-center justify-center text-[#00ff87] border border-[#00ff87]/20">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
              </div>
              <h3 className="text-xl font-bold">Data Privacy & PII</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                Audio/Video recordings are AES-256 encrypted at rest. PII masking is applied automatically via our Data Loss Prevention (DLP) pipeline before any transcript touches our database or analytical dashboards.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-black border border-white/5 rounded-2xl p-8 mt-12">
          <h2 className="text-2xl font-semibold mb-6 text-white">Compliance Certifications</h2>
          <div className="flex flex-wrap gap-4">
            <div className="px-6 py-3 border border-[#00ff87]/30 rounded-full text-sm font-mono text-[#00ff87] bg-[#00ff87]/5">SOC 2 Type II</div>
            <div className="px-6 py-3 border border-white/20 rounded-full text-sm font-mono text-gray-300">GDPR Compliant</div>
            <div className="px-6 py-3 border border-white/20 rounded-full text-sm font-mono text-gray-300">CCPA Ready</div>
            <div className="px-6 py-3 border border-white/20 rounded-full text-sm font-mono text-gray-300">HIPAA Capable (On-Demand)</div>
          </div>
        </section>
      </div>
    </div>
  );
}
