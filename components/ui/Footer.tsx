"use client";

import React from "react";
import Logo from "./Logo";
import { ArrowUpRight } from "lucide-react";

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-brand-fg/10 dark:border-white/10 bg-brand-bg/50 backdrop-blur-md mt-20">
      <div className="mx-auto max-w-7xl px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 md:gap-12 pb-12">
          {/* Logo & Description */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9">
                <Logo />
              </div>
              <span className="text-lg font-black tracking-tight text-brand-fg">
                InterviewAI
              </span>
            </div>
            <p className="text-sm text-brand-fg/60 max-w-xs font-medium leading-relaxed">
              Deploy a distributed Multi-Agent hiring panel that conducts adaptive technical interviews, catches cheating, and generates executive recruiter reports in real-time.
            </p>
            {/* Social Icons */}
            <div className="flex items-center gap-4 pt-2">
              <a href="#" className="text-brand-fg/40 hover:text-accent-green transition-colors" aria-label="X / Twitter">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </a>
              <a href="#" className="text-brand-fg/40 hover:text-accent-green transition-colors" aria-label="LinkedIn">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
              <a href="#" className="text-brand-fg/40 hover:text-accent-green transition-colors" aria-label="GitHub">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482C19.138 20.193 22 16.44 22 12.017 22 6.484 17.522 2 12 2z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Links Column 1: Product */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-fg/40 mb-4">
              Product
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#features" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="/enterprise/dashboard" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors flex items-center gap-1">
                  RecruiterOS <span className="text-[9px] font-black uppercase bg-accent-green/10 text-accent-green px-1.5 py-0.5 rounded">v2</span>
                </a>
              </li>
              <li>
                <a href="/demo" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Interactive Demo
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Enterprise AI
                </a>
              </li>
            </ul>
          </div>

          {/* Links Column 2: Resources */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-fg/40 mb-4">
              Resources
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Documentation
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors flex items-center gap-0.5">
                  Security Hub <ArrowUpRight size={12} className="opacity-60" />
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  XeLaTeX Reports
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  API Status
                </a>
              </li>
            </ul>
          </div>

          {/* Links Column 3: Company */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-brand-fg/40 mb-4">
              Company
            </h4>
            <ul className="space-y-2.5">
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Careers
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Blog
                </a>
              </li>
              <li>
                <a href="#" className="text-sm font-semibold text-brand-fg/70 hover:text-accent-green transition-colors">
                  Contact Support
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-brand-fg/5 dark:border-white/5 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-semibold text-brand-fg/40">
          <span>
            © {new Date().getFullYear()} InterviewAI Inc. All rights reserved.
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-green animate-pulse" />
            Initializing intelligence globally
          </span>
        </div>
      </div>
    </footer>
  );
}
