import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import Footer from "@/components/ui/Footer";
import BackgroundEffects from "@/components/ui/BackgroundEffects";

export const metadata: Metadata = {
  title: "Pricing · InterviewAI",
  description: "How to get access to InterviewAI.",
};

const FEATURES = [
  "AI-led interviews with adaptive questions",
  "Technical, behavioral, authenticity and recruiter scoring",
  "Coding round in Python, JavaScript, Java and C++",
  "Integrity signals with short flagged clips",
  "Interview reports with PDF export",
  "Replay timeline and decision audit trail",
];

export default function PricingPage() {
  return (
    <main className="relative min-h-screen bg-brand-bg text-brand-fg overflow-hidden flex flex-col">
      <BackgroundEffects />
      <Navbar />

      <div className="relative z-10 max-w-3xl mx-auto px-6 pt-24 text-center w-full">
        <h1 className="text-4xl md:text-6xl font-black tracking-tight mb-4">Pricing</h1>
        <p className="text-brand-fg/60 max-w-2xl mx-auto text-lg mb-12">
          InterviewAI is in early access. Prices are not published yet, and there is no online
          payment. Tell us about your team and we will talk it through.
        </p>

        <div className="glass-panel p-8 rounded-[32px] border border-accent-green/30 bg-accent-green/[0.02] text-left">
          <h2 className="text-2xl font-black mb-6">What is included today</h2>
          <ul className="space-y-4 mb-10">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm font-medium text-brand-fg/90">
                <Check size={16} className="text-accent-green shrink-0 mt-0.5" />
                {feature}
              </li>
            ))}
          </ul>
          <Link
            href="/contact"
            className="w-full rounded-2xl py-4 flex items-center justify-center gap-2 text-sm font-bold bg-brand-fg text-brand-bg hover:opacity-90 transition"
          >
            Ask about pricing <ArrowRight size={16} />
          </Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}
