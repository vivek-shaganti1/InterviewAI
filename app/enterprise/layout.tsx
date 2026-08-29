"use client";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "framer-motion";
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
  User,
  LogOut,
  Sparkles,
  Settings2,
  ChevronRight,
  Mail,
} from "lucide-react";
import { getEnterpriseUser } from "@/app/enterprise/actions/team";
import { Logo } from "@/components/ui/Logo";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/enterprise/dashboard", icon: LayoutDashboard },
  { label: "Interview Rooms", href: "/enterprise/rooms", icon: DoorOpen },
  { label: "Candidates", href: "/enterprise/candidates", icon: Users },
  { label: "Analytics", href: "/enterprise/analytics", icon: BarChart3 },
  { label: "Reports", href: "/enterprise/reports", icon: FileText },
  { label: "Team Management", href: "/enterprise/team", icon: Shield },
  { label: "Email Delivery", href: "/enterprise/emails", icon: Mail },
];

// Web Audio API Synthesizer for high-tech UI feedback
let sharedAudioCtx: AudioContext | null = null;

const playFeedbackSound = (type: "hover" | "click") => {
  if (typeof window === "undefined") return;
  if (typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  
  try {
    if (!sharedAudioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      sharedAudioCtx = new AudioContextClass();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") ctx.resume();
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    // Every hover built two AudioNodes wired into the destination and never
    // tore them down. The oscillator stopped, but the graph kept growing for
    // the lifetime of the page.
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch { /* already torn down */ }
    };

    if (type === "hover") {
      osc.frequency.setValueAtTime(1400, ctx.currentTime);
      gain.gain.setValueAtTime(0.003, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.03);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } else if (type === "click") {
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.015, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    }
  } catch (e) {
    // Ignored if user context hasn't interacted or audio is blocked
  }
};

export default function EnterpriseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string; avatarUrl?: string | null } | null>(null);
  const [org, setOrg] = useState<{ name: string; plan: string; logoUrl?: string | null } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const router = useRouter();

  // Parallax glow effect tracking mouse movement relative to the sidebar
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 25, stiffness: 200 };
  const glowX = useSpring(mouseX, springConfig);
  const glowY = useSpring(mouseY, springConfig);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!sidebarRef.current) return;
    const rect = sidebarRef.current.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  useEffect(() => {
    async function loadUser() {
      try {
        const res = await getEnterpriseUser();
        if (res.data) {
          setUser({ name: res.data.name, role: res.data.role, avatarUrl: (res.data as any).avatarUrl });
          if (res.data.organization) {
            setOrg({
              name: res.data.organization.name,
              plan: res.data.organization.plan,
              logoUrl: (res.data.organization as any).logoUrl
            });
          }
        } else {
          // Rendering the shell with an empty org name and role "Observer" drops
          // an un-onboarded recruiter onto a broken dashboard. Route them the
          // same way the rooms/candidates pages already do.
          if (res.error === "No organization configured") {
            router.replace("/onboarding");
            return;
          }
          if (res.error === "Unauthorized") {
            router.replace("/login");
            return;
          }
          setLoadError(res.error || "Could not load your account.");
        }
      } catch (err: any) {
        console.error("Failed to load enterprise user details:", err);
        setLoadError(err?.message || "Could not load your account.");
      } finally {
        setIsLoading(false);
      }
    }
    loadUser();
  }, [router]);

  const displayOrg = org || { name: "", plan: "" };
  const displayUser = user || { name: "", role: "" };
  
  const rolePermissions: Record<string, string[]> = {
    "Admin": ["view_dashboard", "view_rooms", "view_candidates", "view_analytics", "view_reports", "manage_team", "manage_settings"],
    "Manager": ["view_dashboard", "view_rooms", "view_candidates", "view_analytics", "view_reports", "manage_team", "manage_settings"],
    "Recruiter": ["view_dashboard", "view_rooms", "view_candidates", "view_analytics", "view_reports", "manage_settings"],
    "Hiring Manager": ["view_dashboard", "view_rooms", "view_candidates", "view_reports"],
    "Observer": ["view_dashboard", "view_rooms", "view_candidates", "view_reports"]
  };

  const userRole = displayUser.role || "Observer";
  const permissions = rolePermissions[userRole] || rolePermissions["Observer"];
  
  const filteredNavItems = NAV_ITEMS.filter(item => {
    if (item.label === "Dashboard" && !permissions.includes("view_dashboard")) return false;
    if (item.label === "Interview Rooms" && !permissions.includes("view_rooms")) return false;
    if (item.label === "Candidates" && !permissions.includes("view_candidates")) return false;
    if (item.label === "Analytics" && !permissions.includes("view_analytics")) return false;
    if (item.label === "Reports" && !permissions.includes("view_reports")) return false;
    if (item.label === "Team Management" && !permissions.includes("manage_team")) return false;
    if (item.label === "Email Delivery" && !permissions.includes("manage_settings")) return false;
    return true;
  });

  const userInitials = displayUser.name
    ? displayUser.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "";

  return (
    <div className="min-h-screen bg-brand-bg text-brand-fg flex relative overflow-hidden font-sans select-none">
      
      {/* Dynamic Cyberpunk Background Neural Grid overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none -z-20" />
      <motion.div 
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.15, 0.25, 0.15],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute top-[-10%] left-[-5%] w-[800px] h-[800px] rounded-full bg-accent-green/5 blur-[180px] pointer-events-none -z-20" 
      />
      <motion.div 
        animate={{
          scale: [1, 0.9, 1],
          opacity: [0.1, 0.2, 0.1],
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute bottom-[-5%] right-[-5%] w-[700px] h-[700px] rounded-full bg-teal-500/5 blur-[180px] pointer-events-none -z-20" 
      />
      <div className="absolute top-[30%] left-[25%] w-[500px] h-[500px] rounded-full bg-emerald-500/3 blur-[220px] pointer-events-none -z-20" />

      {/* Mobile Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-md lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Futuristic Floating OS Sidebar */}
      <motion.aside
        ref={sidebarRef}
        onMouseMove={handleMouseMove}
        animate={{ width: isCollapsed ? 80 : 270 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className={`fixed lg:sticky top-4 left-4 z-50 h-[calc(100vh-2rem)] my-4 ml-4 rounded-[28px] border border-zinc-200/90 dark:border-white/5 bg-white dark:bg-neutral-950/45 backdrop-blur-3xl flex flex-col justify-between overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.06)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0 w-[270px]" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Dynamic Glow Overlay following cursor */}
        <motion.div
          className="absolute w-56 h-56 rounded-full bg-accent-green/10 blur-[80px] pointer-events-none -z-10"
          style={{ left: useTransform(glowX, (v) => v - 112), top: useTransform(glowY, (v) => v - 112) }}
        />

        {/* TOP: Organization Capsule / Holographic Panel */}
        <div className="p-4 border-b border-zinc-100 dark:border-white/5 relative overflow-hidden group">
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3 overflow-hidden">
              {/* Custom Brand Logo */}
              <Logo size={36} className="transition-transform group-hover:scale-105 shrink-0" />

              {/* Title and Badge */}
              {!isCollapsed && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col min-w-0"
                >
                  {isLoading ? (
                    <>
                      <div className="h-4 w-24 bg-zinc-200 dark:bg-white/10 rounded animate-pulse" />
                      <div className="h-3 w-12 bg-zinc-200 dark:bg-white/10 rounded animate-pulse mt-1" />
                    </>
                  ) : (
                    <>
                      <span className="text-xs font-black tracking-tight bg-gradient-to-r from-zinc-950 to-zinc-800 dark:from-white dark:to-white/70 bg-clip-text text-transparent truncate">
                        {displayOrg.name}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-accent-green"></span>
                        </span>
                        <span className="text-[8px] font-black uppercase tracking-widest text-accent-green bg-accent-green/10 px-1.5 py-0.5 rounded border border-accent-green/20">
                          {displayOrg.plan}
                        </span>
                      </div>
                    </>
                  )}
                </motion.div>
              )}
            </div>

            {/* Sidebar Collapse Toggle Button */}
            <button
              onClick={() => {
                playFeedbackSound("click");
                setIsCollapsed(!isCollapsed);
              }}
              className="hidden lg:flex p-1.5 rounded-lg border border-zinc-200 dark:border-white/5 hover:border-accent-green/30 bg-zinc-50 dark:bg-white/5 hover:bg-accent-green/10 text-zinc-900 dark:text-white/50 hover:text-accent-green transition-colors"
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-zinc-800 dark:text-white/40 hover:text-black dark:hover:text-white p-1 hover:bg-zinc-100 dark:hover:bg-white/5 rounded-lg"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* MIDDLE: Futuristic Navigation List */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto custom-scrollbar">
          {filteredNavItems.map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  playFeedbackSound("click");
                  setSidebarOpen(false);
                }}
                onMouseEnter={() => playFeedbackSound("hover")}
              >
                <div
                  className={`group relative flex items-center gap-3 rounded-2xl px-3 py-3 text-xs transition-all duration-300 cursor-pointer overflow-hidden ${
                    isActive
                      ? "text-emerald-700 dark:text-accent-green font-extrabold shadow-sm bg-emerald-500/15 dark:bg-accent-green/10 border-l-4 border-emerald-500 dark:border-accent-green"
                      : "text-zinc-800 hover:text-black dark:text-white/45 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 font-bold"
                  }`}
                >
                  {/* Icon with Hover Spring Scale & Rotation */}
                  <motion.div
                    whileHover={{ scale: 1.15, rotate: 5 }}
                    className={`shrink-0 transition-transform ${isActive ? "text-emerald-600 dark:text-accent-green" : "text-zinc-700 dark:text-white/40"}`}
                  >
                    <item.icon size={16} />
                  </motion.div>

                  {/* Label */}
                  {!isCollapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex-1"
                    >
                      {item.label}
                    </motion.span>
                  )}

                  {/* AI Pulse indicator */}
                  {isActive && !isCollapsed && (
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-green opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-accent-green"></span>
                    </span>
                  )}
                </div>
              </Link>
            );
          })}

          <div className="my-4 border-t border-zinc-200 dark:border-white/5 px-2" />

          {/* Settings Section with Header (if not collapsed) */}
          {!isCollapsed && (
            <div className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.15em] text-zinc-900 dark:text-white/30 flex items-center gap-1.5 mb-2">
              <Settings2 size={10} /> Control Center
            </div>
          )}

          {/* Profile Settings Link */}
          <Link
            href="/enterprise/settings/profile"
            onClick={() => {
              playFeedbackSound("click");
              setSidebarOpen(false);
            }}
            onMouseEnter={() => playFeedbackSound("hover")}
          >
            <div
              className={`group relative flex items-center gap-3 rounded-2xl px-3 py-3 text-xs transition-all duration-300 cursor-pointer overflow-hidden ${
                pathname === "/enterprise/settings/profile"
                  ? "text-emerald-700 dark:text-accent-green font-extrabold shadow-sm bg-emerald-500/15 dark:bg-accent-green/10 border-l-4 border-emerald-500 dark:border-accent-green"
                  : "text-zinc-800 hover:text-black dark:text-white/45 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/5 font-bold"
              }`}
            >
              <motion.div 
                whileHover={{ scale: 1.15, rotate: 5 }} 
                className={`shrink-0 ${pathname === "/enterprise/settings/profile" ? "text-emerald-600 dark:text-accent-green" : "text-zinc-700 dark:text-white/40"}`}
              >
                <User size={16} />
              </motion.div>
              {!isCollapsed && <span className="flex-1">Profile Settings</span>}
            </div>
          </Link>

          {/* Organization Settings link removed - Consolidated into Profile Settings */}
        </nav>

        {/* BOTTOM: Recruiter / User Capsule Info with Glowing Avatar */}
        <div className="p-3 border-t border-zinc-200 dark:border-white/5 space-y-3">
          <div className="bg-zinc-100 dark:bg-white/[0.01] p-2.5 rounded-2xl border border-zinc-300/80 dark:border-white/5 flex items-center gap-3 relative overflow-hidden group shadow-[0_2px_8px_rgba(0,0,0,0.02)] dark:shadow-none">
            {/* Circular Avatar with Animated Gradient Border */}
            <div className="relative h-9 w-9 shrink-0 rounded-full p-[1.5px] bg-gradient-to-tr from-purple-500 via-violet-600 to-accent-green animate-gradient-spin">
              <div className="h-full w-full rounded-full bg-neutral-900 flex items-center justify-center text-xs font-black text-white uppercase font-mono tracking-wider overflow-hidden">
                {isLoading ? (
                  <div className="h-full w-full bg-white/10 animate-pulse" />
                ) : displayUser.avatarUrl ? (
                  <img src={displayUser.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  userInitials
                )}
              </div>
              {/* Online status indicator */}
              <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-accent-green border-2 border-neutral-900 shadow-[0_0_6px_#00ff88]" />
            </div>

            {/* Recruiter Identity info */}
            {!isCollapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex-1 min-w-0"
              >
                {isLoading ? (
                  <>
                    <div className="h-4 w-20 bg-zinc-200 dark:bg-white/10 rounded animate-pulse" />
                    <div className="h-3 w-16 bg-zinc-200 dark:bg-white/10 rounded animate-pulse mt-1" />
                  </>
                ) : (
                  <>
                    <div className="text-xs font-black text-zinc-950 dark:text-white leading-tight truncate">
                      {displayUser.name}
                    </div>
                    <div className="flex items-center gap-1 text-[9px] font-bold text-zinc-800 dark:text-white/50 uppercase tracking-widest mt-0.5">
                      <Shield size={9} className="text-accent-green shrink-0" />
                      {displayUser.role}
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </div>

          {/* Quick Platform / Signout controls */}
          <div className="space-y-1">
            <Link
              href="/"
              onClick={() => playFeedbackSound("click")}
              onMouseEnter={() => playFeedbackSound("hover")}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[10px] font-bold text-zinc-800 hover:text-black hover:bg-zinc-100 dark:text-white/35 dark:hover:text-white dark:hover:bg-white/5 transition-colors group"
            >
              <ChevronLeft size={12} className="group-hover:-translate-x-0.5 transition-transform" />
              {!isCollapsed && <span>Back to Platform</span>}
            </Link>

            <button
              onClick={async () => {
                playFeedbackSound("click");
                const { createBrowserClient } = await import("@supabase/ssr");
                const supabase = createBrowserClient(
                  process.env.NEXT_PUBLIC_SUPABASE_URL!,
                  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
                );
                await supabase.auth.signOut();
                window.location.href = "/login";
              }}
              onMouseEnter={() => playFeedbackSound("hover")}
              className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-[10px] font-bold text-red-500 hover:text-red-600 hover:bg-red-500/10 dark:text-red-400/65 dark:hover:text-red-400 dark:hover:bg-red-500/10 transition-all text-left"
            >
              <LogOut size={12} />
              {!isCollapsed && <span>Log Out</span>}
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Navigation Header */}
        <header className="sticky top-0 z-30 lg:hidden glass-panel border-b border-brand-fg/5 dark:border-white/5 px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-brand-fg/60 hover:text-brand-fg p-2 hover:bg-white/5 rounded-xl transition-colors"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <Building2 size={14} className="text-accent-green" />
              <span className="text-xs font-black tracking-tight">{displayOrg.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-accent-green bg-accent-green/10 px-2 py-0.5 rounded border border-accent-green/20">
              {displayOrg.plan}
            </span>
          </div>
        </header>

        {/* Content Wrapper with Route Transitions */}
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {loadError ? (
              // Do not mount the page when the account could not be resolved —
              // every child would query against a missing organization.
              <div className="py-24 text-center space-y-4 max-w-md mx-auto">
                <div className="text-base font-bold text-red-400">Could not load your workspace</div>
                <p className="text-xs text-brand-fg/60 font-medium leading-relaxed">{loadError}</p>
                <div className="flex justify-center gap-3 pt-2">
                  <Link
                    href="/onboarding"
                    className="px-4 py-2 bg-accent-green text-brand-bg rounded-xl text-xs font-bold shadow-[0_0_15px_rgba(34,197,94,0.3)] hover:brightness-110 transition"
                  >
                    Setup Workspace
                  </Link>
                  <Link
                    href="/login"
                    className="px-4 py-2 bg-brand-fg/5 border border-brand-fg/10 rounded-xl text-xs font-bold hover:bg-brand-fg/10 transition"
                  >
                    Sign In Again
                  </Link>
                </div>
              </div>
            ) : (
              children
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
