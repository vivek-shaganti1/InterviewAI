"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  DoorOpen,
  Users,
  BarChart3,
  FileText,
  ChevronLeft,
  Building2,
  Menu,
  X,
  Shield,
} from "lucide-react";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/enterprise/dashboard", icon: LayoutDashboard },
  { label: "Interview Rooms", href: "/enterprise/rooms", icon: DoorOpen },
  { label: "Candidates", href: "/enterprise/candidates", icon: Users },
  { label: "Analytics", href: "/enterprise/analytics", icon: BarChart3 },
  { label: "Reports", href: "/enterprise/reports", icon: FileText },
];

const DEMO_ORG = { name: "Acme AI Corp", plan: "Enterprise" };
const DEMO_USER = { name: "Jennifer Walsh", role: "Organization Admin" };

export default function EnterpriseLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-brand-bg text-brand-fg flex">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 glass-panel border-r border-brand-fg/5 dark:border-white/5 flex flex-col transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Org Branding */}
        <div className="p-5 border-b border-brand-fg/5 dark:border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-accent-green to-accent-emerald flex items-center justify-center">
                <Building2 size={16} className="text-white" />
              </div>
              <div>
                <div className="text-sm font-black tracking-tight">{DEMO_ORG.name}</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-accent-green">
                  {DEMO_ORG.plan}
                </div>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-brand-fg/40 hover:text-brand-fg"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || pathname?.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold tracking-wide transition-all duration-300 ${
                  isActive
                    ? "bg-accent-green/10 text-accent-green"
                    : "text-brand-fg/40 hover:text-brand-fg hover:bg-brand-fg/5 dark:hover:bg-white/5"
                }`}
              >
                <item.icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Recruiter Info */}
        <div className="p-4 border-t border-brand-fg/5 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center text-xs font-black text-white">
              JW
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate">{DEMO_USER.name}</div>
              <div className="flex items-center gap-1 text-[10px] font-medium text-brand-fg/40">
                <Shield size={8} />
                {DEMO_USER.role}
              </div>
            </div>
          </div>
        </div>

        {/* Back to Home */}
        <div className="p-3 border-t border-brand-fg/5 dark:border-white/5">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-[10px] font-bold text-brand-fg/30 hover:text-brand-fg transition-colors"
          >
            <ChevronLeft size={12} />
            Back to Platform
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 lg:hidden glass-panel border-b border-brand-fg/5 dark:border-white/5 px-4 h-14 flex items-center">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-brand-fg/60 hover:text-brand-fg"
          >
            <Menu size={20} />
          </button>
          <div className="ml-3 flex items-center gap-2">
            <Building2 size={14} className="text-accent-green" />
            <span className="text-xs font-black">{DEMO_ORG.name}</span>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
