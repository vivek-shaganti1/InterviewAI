"use client";

import React from "react";
import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";
import Navbar from "@/components/ui/Navbar";
import BackgroundEffects from "@/components/ui/BackgroundEffects";

export default function TestimonialsPage() {
  const testimonials = [
    {
      name: "Sarah Jenkins",
      role: "Frontend Engineer @ TechCorp",
      quote: "The AI feedback on my filler words completely transformed how I speak. I walked into my final round feeling like a totally different candidate.",
    },
    {
      name: "David Chen",
      role: "Fullstack Developer",
      quote: "Practicing system design questions with an AI that actively watches my gaze forced me to stay focused. I landed a Senior role two weeks later.",
    },
    {
      name: "Aisha Patel",
      role: "React Native Specialist",
      quote: "The glowing UI is beautiful, but the pacing analysis is what saved me. I realized I spoke way too fast when nervous.",
    },
    {
      name: "Michael Torres",
      role: "Backend Engineer",
      quote: "Incredible tool. The cheating detection sandbox helped me ensure my setup was pristine before the real proctored exam.",
    }
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-brand-bg text-brand-fg">
      <BackgroundEffects />
      <Navbar />

      <section className="relative z-10 mx-auto max-w-7xl px-6 py-24 pt-32">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl md:text-7xl font-black tracking-tight text-brand-fg mb-6"
          >
            Loved by Developers <br/>
            <span className="bg-gradient-to-r from-accent-green to-teal-500 bg-clip-text text-transparent drop-shadow-[0_0_25px_rgba(0,255,135,0.4)]">Worldwide.</span>
          </motion.h1>
          <div className="flex items-center justify-center gap-1 mb-4">
            {[1,2,3,4,5].map(i => <Star key={i} className="text-yellow-400 fill-yellow-400" size={24} />)}
          </div>
          <p className="text-xl text-brand-fg/70">Join thousands of engineers who used our AI to conquer their interview anxiety.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {testimonials.map((test, i) => (
            <motion.div
              key={test.name}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * i }}
              whileHover={{ y: -5, boxShadow: "0 0 25px rgba(0,255,135,0.1)" }}
              className="glass-panel p-8 rounded-3xl border border-accent-green/10 bg-brand-bg/40 backdrop-blur-md relative"
            >
              <Quote className="absolute top-8 right-8 text-accent-green/20 w-16 h-16 -z-10" />
              <p className="text-lg font-medium leading-relaxed mb-8">"{test.quote}"</p>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-accent-green/20 border border-accent-green flex items-center justify-center text-accent-green font-bold">
                  {test.name.charAt(0)}
                </div>
                <div>
                  <h4 className="font-bold">{test.name}</h4>
                  <p className="text-xs text-brand-fg/50">{test.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>
    </main>
  );
}
