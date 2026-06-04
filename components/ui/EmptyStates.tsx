import React from 'react';
import { motion } from 'framer-motion';
import { DoorOpen, FileText, Users, Link as LinkIcon, Plus } from 'lucide-react';
import Link from 'next/link';

export function EmptyDashboardState() {
  const cards = [
    {
      title: "Create Your First Room",
      description: "Set up an isolated interview environment with custom anti-cheating rules.",
      icon: DoorOpen,
      href: "/enterprise/rooms/create",
      color: "text-accent-green",
      bg: "bg-accent-green/10",
      border: "border-accent-green/20"
    },
    {
      title: "Upload Job Description",
      description: "Let our AI automatically generate tailored technical questions.",
      icon: FileText,
      href: "/enterprise/rooms/create?step=jd",
      color: "text-blue-400",
      bg: "bg-blue-400/10",
      border: "border-blue-400/20"
    },
    {
      title: "Invite Team Members",
      description: "Add recruiters and hiring managers to review AI evaluation reports.",
      icon: Users,
      href: "/enterprise/team",
      color: "text-purple-400",
      bg: "bg-purple-400/10",
      border: "border-purple-400/20"
    },
    {
      title: "Invite Candidates",
      description: "Generate secure links for candidates to begin their technical screening.",
      icon: LinkIcon,
      href: "/enterprise/rooms",
      color: "text-amber-400",
      bg: "bg-amber-400/10",
      border: "border-amber-400/20"
    }
  ];

  return (
    <div className="max-w-4xl mx-auto py-12 px-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        className="text-center mb-12"
      >
        <h2 className="text-3xl font-black tracking-tight mb-3">Welcome to <span className="text-accent-green">InterviewAI</span></h2>
        <p className="text-brand-fg/60 text-lg max-w-2xl mx-auto">
          Your workspace is ready. Set up your first interview room to start evaluating candidates with our advanced AI orchestrator.
        </p>
      </motion.div>

      <div className="grid md:grid-cols-2 gap-6">
        {cards.map((card, i) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
          >
            <Link 
              href={card.href}
              className={`block h-full p-6 rounded-3xl border border-brand-fg/10 glass-panel hover:-translate-y-1 hover:shadow-2xl hover:${card.border} transition-all group`}
            >
              <div className={`w-12 h-12 rounded-2xl ${card.bg} ${card.color} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                <card.icon size={24} />
              </div>
              <h3 className="text-xl font-bold mb-2 flex items-center justify-between">
                {card.title}
                <Plus size={18} className="text-brand-fg/30 group-hover:text-brand-fg/70 transition-colors" />
              </h3>
              <p className="text-sm text-brand-fg/50 leading-relaxed">
                {card.description}
              </p>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
