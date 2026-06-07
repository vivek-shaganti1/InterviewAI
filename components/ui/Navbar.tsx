"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ThemeToggle from "./ThemeToggle";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";

const NAV_ITEMS = [
  { name: "Home", href: "/" },
  { name: "Features", href: "/features" },
  { name: "Enterprise AI", href: "/enterprise/dashboard" },
  { name: "RecruiterOS", href: "/dashboard" },
  { name: "Docs", href: "/docs" },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const activeItem = NAV_ITEMS.find(item => item.href === pathname)?.name || "Home";

  return (
    <motion.header
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] as const }}
      className="sticky top-5 z-50 mx-auto w-full max-w-5xl px-4 md:px-0"
    >
      <div className="glass-panel w-full rounded-full py-2.5 pl-6 pr-3 flex items-center justify-between border-brand-fg/5 dark:border-white/5 shadow-[0_15px_40px_-15px_rgba(0,0,0,0.1)] dark:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.4)] backdrop-blur-md">
        
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-accent-green"></span>
          </span>
          <h1 className="text-xl font-bold tracking-tight text-brand-fg transition duration-300 group-hover:text-glow-green">
            Interview
            <span className="bg-gradient-to-r from-accent-green to-accent-emerald bg-clip-text text-transparent font-black">
              AI
            </span>
          </h1>
        </Link>

        {/* Desktop Navigation Items */}
        <nav className="hidden md:flex items-center gap-1.5">
          {NAV_ITEMS.map((item, idx) => (
            <Link
              key={item.name}
              href={item.href}
              className="relative block"
            >
              <motion.div
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                whileTap={{ scale: 0.95 }}
                className="relative px-4 py-2 text-sm font-medium text-brand-fg/70 transition-colors duration-300 hover:text-brand-fg rounded-full cursor-pointer"
              >
                {/* Active Tab Background */}
                {activeItem === item.name && (
                  <motion.div
                    layoutId="active-nav"
                    className="absolute inset-0 bg-accent-green/20 dark:bg-accent-green/10 border border-accent-green/30 rounded-full shadow-[0_0_15px_rgba(0,255,135,0.3)] -z-10"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}

                {/* Hover Indicator Bubble */}
                <AnimatePresence>
                  {hoveredIndex === idx && activeItem !== item.name && (
                    <motion.div
                      layoutId="hover-nav"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="absolute inset-0 bg-accent-green/5 dark:bg-accent-green/5 border border-accent-green/10 rounded-full -z-10"
                      transition={{ duration: 0.2 }}
                    />
                  )}
                </AnimatePresence>

                <span className={`relative z-10 transition-colors duration-300 ${activeItem === item.name ? "text-accent-green drop-shadow-[0_0_8px_rgba(0,255,135,0.6)]" : ""}`}>
                    {item.name}
                </span>
              </motion.div>
            </Link>
          ))}
        </nav>

        {/* Action Panel */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          
          <motion.button 
            onClick={() => router.push("/onboarding")}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className="relative inline-flex items-center justify-center rounded-full bg-brand-fg text-brand-bg px-5 py-2 text-xs font-semibold overflow-hidden group shadow-md hover:shadow-[0_0_20px_rgba(0,255,135,0.3)] transition-all duration-300"
          >
            {/* Animated Gradient Background Highlight */}
            <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-accent-green via-accent-emerald to-accent-green bg-[size:200%] opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-glow-border pointer-events-none -z-10" />
            <span className="relative z-10 flex items-center gap-1 group-hover:text-white transition-colors duration-300">
              Start Interview
            </span>
          </motion.button>
        </div>

      </div>
    </motion.header>
  );
}