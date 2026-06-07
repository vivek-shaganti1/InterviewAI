"use client";
import React from 'react';
import { motion } from 'framer-motion';

export default function APIReferencePage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white p-8 font-sans selection:bg-[#00ff87] selection:text-black">
      <div className="max-w-6xl mx-auto space-y-12">
        <header>
          <motion.h1 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-5xl font-extrabold tracking-tight mb-4"
          >
            API <span className="text-[#00ff87]">Reference</span>
          </motion.h1>
          <p className="text-xl text-gray-400">
            Programmatically manage interviews, retrieve dossiers, and sync data via our RESTful endpoints.
          </p>
        </header>

        <section className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-md">
          <div className="border-b border-white/10 bg-black/50 p-4 px-6 flex items-center justify-between">
            <h3 className="text-lg font-bold">Create Interview Session</h3>
            <span className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-bold rounded">POST</span>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-400 text-sm">
              Endpoint: <code className="text-[#00ff87] bg-black px-2 py-1 rounded">https://api.platform.ai/v1/interviews</code>
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h4 className="text-white text-sm font-bold mb-2">Request Body</h4>
                <pre className="bg-black border border-white/10 p-4 rounded-lg text-xs text-gray-300 overflow-x-auto">
                  <code>
{`{
  "candidate_email": "jane@example.com",
  "candidate_name": "Jane Doe",
  "role_id": "role_992xabc",
  "config": {
    "technical_rigor": 85,
    "language_allowed": ["python", "go", "rust"],
    "duration_minutes": 60
  }
}`}
                  </code>
                </pre>
              </div>
              <div>
                <h4 className="text-white text-sm font-bold mb-2">Response (200 OK)</h4>
                <pre className="bg-black border border-white/10 p-4 rounded-lg text-xs text-[#00ff87] overflow-x-auto">
                  <code>
{`{
  "id": "int_445f1zz",
  "status": "pending",
  "invite_url": "https://platform.ai/join/int_445f1zz",
  "expires_at": 1718128800
}`}
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-md mt-8">
          <div className="border-b border-white/10 bg-black/50 p-4 px-6 flex items-center justify-between">
            <h3 className="text-lg font-bold">Retrieve Candidate Dossier</h3>
            <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded">GET</span>
          </div>
          <div className="p-6 space-y-6">
            <p className="text-gray-400 text-sm">
              Endpoint: <code className="text-[#00ff87] bg-black px-2 py-1 rounded">https://api.platform.ai/v1/interviews/&#123;id&#125;/dossier</code>
            </p>
            <div className="bg-black border border-white/10 p-4 rounded-lg text-xs text-[#00ff87] overflow-x-auto">
              <code>
{`{
  "id": "int_445f1zz",
  "overall_score": 92.5,
  "confidence_interval": 0.98,
  "telemetry_flags": [],
  "dimensions": {
    "algorithmic_complexity": 95,
    "communication": 90,
    "edge_cases": 92
  },
  "executive_summary": "Jane demonstrated exceptional proficiency in system design and optimally solved the LRU cache problem...",
  "replay_url": "https://platform.ai/replay/int_445f1zz"
}`}
              </code>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
