"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Trophy, LogIn, ChevronLeft } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

// "/interview" is the room-code lobby for invited candidates, not a practice
// mode, so it is labelled for what it is rather than as a "Daily Challenge".
const NAV_ITEMS = [
  { label: "Dashboard", href: "/network/dashboard", icon: LayoutDashboard },
  { label: "Leaderboard", href: "/network/leaderboard", icon: Trophy },
  { label: "Join with room code", href: "/interview", icon: LogIn },
];

export default function NetworkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-brand-bg text-brand-fg">
      {/* Top Navigation Bar */}
      <nav className="sticky top-0 z-50 glass-panel border-b border-brand-fg/5 dark:border-white/5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo / Back */}
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-bold text-brand-fg/60 hover:text-brand-fg transition-colors"
            >
              <ChevronLeft size={16} />
              <span className="hidden sm:inline">Home</span>
            </Link>

            {/* Brand */}
            <div className="flex items-center gap-2">
              <Logo size={24} />
              <span className="text-sm font-black tracking-wider uppercase text-brand-fg">
                Interview Network
              </span>
            </div>

            {/* Nav Links */}
            <div className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold tracking-wide transition-all duration-300 ${
                      isActive
                        ? "bg-accent-green/10 text-accent-green"
                        : "text-brand-fg/50 hover:text-brand-fg hover:bg-brand-fg/5"
                    }`}
                  >
                    <item.icon size={14} />
                    <span className="hidden md:inline">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
