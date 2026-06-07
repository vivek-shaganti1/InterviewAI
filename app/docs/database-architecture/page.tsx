"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function DatabaseArchitecturePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            Database <span className="text-[#00ff87]">Architecture</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            Powered by Supabase and PostgreSQL, utilizing Edge Functions, pgvector, and Row Level Security for infinite scale and compliance.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-md">
          <h2 className="text-3xl font-semibold mb-6">Entity Relationship Diagram</h2>
          <div className="overflow-x-auto py-8">
            <motion.svg width="800" height="500" viewBox="0 0 800 500" className="mx-auto min-w-[800px]">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#00ff87" />
                </marker>
              </defs>
              
              {/* Tables */}
              <g transform="translate(50, 50)">
                <rect width="180" height="150" rx="8" fill="#111" stroke="#333" />
                <rect width="180" height="30" rx="8" fill="#1a1a1a" />
                <text x="90" y="20" textAnchor="middle" fill="#00ff87" fontSize="14" fontWeight="bold">companies</text>
                <text x="10" y="50" fill="#fff" fontSize="12">id: uuid (PK)</text>
                <text x="10" y="70" fill="#fff" fontSize="12">name: text</text>
                <text x="10" y="90" fill="#fff" fontSize="12">ats_config: jsonb</text>
              </g>

              <g transform="translate(300, 50)">
                <rect width="180" height="150" rx="8" fill="#111" stroke="#333" />
                <rect width="180" height="30" rx="8" fill="#1a1a1a" />
                <text x="90" y="20" textAnchor="middle" fill="#00ff87" fontSize="14" fontWeight="bold">interviews</text>
                <text x="10" y="50" fill="#fff" fontSize="12">id: uuid (PK)</text>
                <text x="10" y="70" fill="#fff" fontSize="12">company_id (FK)</text>
                <text x="10" y="90" fill="#fff" fontSize="12">status: enum</text>
                <text x="10" y="110" fill="#fff" fontSize="12">config: jsonb</text>
              </g>

              <g transform="translate(550, 50)">
                <rect width="180" height="180" rx="8" fill="#111" stroke="#333" />
                <rect width="180" height="30" rx="8" fill="#1a1a1a" />
                <text x="90" y="20" textAnchor="middle" fill="#00ff87" fontSize="14" fontWeight="bold">sessions</text>
                <text x="10" y="50" fill="#fff" fontSize="12">id: uuid (PK)</text>
                <text x="10" y="70" fill="#fff" fontSize="12">interview_id (FK)</text>
                <text x="10" y="90" fill="#fff" fontSize="12">candidate_id (FK)</text>
                <text x="10" y="110" fill="#fff" fontSize="12">score_data: jsonb</text>
                <text x="10" y="130" fill="#fff" fontSize="12">telemetry_ref: text</text>
              </g>

              <g transform="translate(300, 280)">
                <rect width="180" height="150" rx="8" fill="#111" stroke="#333" />
                <rect width="180" height="30" rx="8" fill="#1a1a1a" />
                <text x="90" y="20" textAnchor="middle" fill="#00ff87" fontSize="14" fontWeight="bold">memory_vectors</text>
                <text x="10" y="50" fill="#fff" fontSize="12">id: uuid (PK)</text>
                <text x="10" y="70" fill="#fff" fontSize="12">session_id (FK)</text>
                <text x="10" y="90" fill="#fff" fontSize="12">embedding: vector(1536)</text>
                <text x="10" y="110" fill="#fff" fontSize="12">content: text</text>
              </g>

              {/* Relations */}
              <line x1="230" y1="125" x2="300" y2="125" stroke="#00ff87" strokeWidth="2" markerEnd="url(#arrow)" />
              <line x1="480" y1="125" x2="550" y2="125" stroke="#00ff87" strokeWidth="2" markerEnd="url(#arrow)" />
              <path d="M 640 230 L 640 355 L 480 355" fill="none" stroke="#00ff87" strokeWidth="2" markerEnd="url(#arrow)" />

            </motion.svg>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-black border border-white/5 p-8 rounded-2xl">
            <h3 className="text-[#00ff87] text-xl font-bold mb-4">pgvector for AI Memory</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              We leverage the Postgres `pgvector` extension natively to store and query highly dimensional embeddings of the interview transcript. This allows the AI agent to instantly recall context from minutes prior using Cosine Similarity matching without bloating the LLM prompt context window.
            </p>
            <pre className="bg-[#111] p-4 rounded-lg text-xs text-gray-300">
              <code>
{`-- Example similarity search
SELECT content
FROM memory_vectors
WHERE session_id = 'uuid'
ORDER BY embedding <-> '[0.1, 0.2, ...]'
LIMIT 5;`}
              </code>
            </pre>
          </div>

          <div className="bg-black border border-white/5 p-8 rounded-2xl">
            <h3 className="text-[#00ff87] text-xl font-bold mb-4">Row Level Security (RLS)</h3>
            <p className="text-gray-400 text-sm leading-relaxed mb-4">
              Absolute multi-tenant isolation. Utilizing Supabase's native RLS, database queries executed via the client or edge functions are automatically scoped to the authenticated user's `tenant_id`. Data crossover is cryptographically impossible at the database layer.
            </p>
            <pre className="bg-[#111] p-4 rounded-lg text-xs text-gray-300">
              <code>
{`-- Immutable tenant isolation
CREATE POLICY tenant_isolation ON sessions
FOR ALL
USING (
  company_id = auth.jwt()->>'company_id'
);`}
              </code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
