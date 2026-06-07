"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "./Logo";
import ThemeToggle from "./ThemeToggle";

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
      className="sticky top-5 z-[200] mx-auto w-full max-w-5xl px-4 md:px-0"
    >
      <div className="w-full rounded-full py-2.5 pl-6 pr-3 flex items-center justify-between border border-[rgba(255,255,255,0.08)] bg-[rgba(8,8,8,0.65)] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.4)] backdrop-blur-[20px]">
        
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group transition-transform hover:scale-105">
          <Logo variant="lockup" size={32} />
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
                className="relative px-4 py-2 text-sm font-medium text-[rgba(255,255,255,0.65)] transition-colors duration-300 hover:text-white rounded-full cursor-pointer"
              >
                {/* Active Tab Background */}
                {activeItem === item.name && (
                  <motion.div
                    layoutId="active-nav"
                    className="absolute inset-0 bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] rounded-full shadow-inner -z-10"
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
                      className="absolute inset-0 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.05)] rounded-full -z-10"
                      transition={{ duration: 0.2 }}
                    />
                  )}
                </AnimatePresence>

                <span className={`relative z-10 transition-colors duration-300 ${activeItem === item.name ? "text-white" : ""}`}>
                    {item.name}
                </span>
              </motion.div>
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <motion.button 
            onClick={() => router.push("/onboarding")}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.98 }}
            className="relative inline-flex items-center justify-center rounded-full bg-white text-black px-5 py-2 text-xs font-semibold overflow-hidden shadow-[0_2px_10px_rgba(255,255,255,0.1)] hover:bg-[#f0f0f0] transition-all duration-300"
          >
            <span className="relative z-10 flex items-center gap-1 transition-colors duration-300">
              Start Interview
            </span>
          </motion.button>
        </div>

      </div>
    </motion.header>
  );
}