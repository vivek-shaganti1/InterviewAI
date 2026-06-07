import Link from "next/link";
import { Users, LayoutDashboard, Activity, Settings, LogOut } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen bg-brand-bg text-brand-fg selection:bg-accent-green/30">
            {/* Sidebar Navigation */}
            <aside className="w-64 border-r border-brand-fg/5 dark:border-white/5 bg-brand-bg/40 backdrop-blur-3xl flex flex-col">
                <div className="p-6 flex items-center gap-2">
                    <Logo size={24} />
                    <h1 className="text-xl font-bold tracking-tighter bg-gradient-to-r from-white to-white/50 bg-clip-text text-transparent">
                        Recruiter<span className="text-accent-green">OS</span>
                    </h1>
                </div>

                <nav className="flex-1 px-4 space-y-2 mt-4">
                    <NavItem href="/dashboard" icon={<LayoutDashboard size={18} />} label="Overview" />
                    <NavItem href="/dashboard/candidates" icon={<Users size={18} />} label="Candidates" />
                    <NavItem href="/dashboard/analytics" icon={<Activity size={18} />} label="Analytics" />
                </nav>

                <div className="p-4 border-t border-brand-fg/5 dark:border-white/5 space-y-2">
                    <NavItem href="/dashboard/settings" icon={<Settings size={18} />} label="Settings" />
                    <button className="flex w-full items-center gap-3 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 rounded-xl transition-colors">
                        <LogOut size={18} />
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 overflow-y-auto">
                {children}
            </main>
        </div>
    );
}

function NavItem({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
    return (
        <Link href={href} className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-brand-fg/70 hover:text-brand-fg hover:bg-brand-fg/5 rounded-xl transition-colors">
            {icon}
            {label}
        </Link>
    );
}
