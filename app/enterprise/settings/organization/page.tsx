"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Building2, ArrowRight } from "lucide-react";

export default function OrganizationSettingsPage() {
  const router = useRouter();

  useEffect(() => {
    // Optionally redirect immediately, but for UX let's show the message first
    const timer = setTimeout(() => {
      router.push("/enterprise/settings/profile?tab=branding");
    }, 2000);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-2xl mx-auto text-center space-y-6">
      <div className="w-16 h-16 bg-brand-fg/5 border border-brand-fg/10 rounded-full flex items-center justify-center shadow-sm">
        <Building2 className="w-8 h-8 text-accent-green" />
      </div>
      <h1 className="text-3xl font-black tracking-tight text-brand-fg">Organization Settings Moved</h1>
      <p className="text-sm font-medium text-brand-fg/60 max-w-md">
        Organization settings and team management have been consolidated into your Profile Settings under the Company Branding and Team tabs for a unified experience.
      </p>
      
      <button
        onClick={() => router.push("/enterprise/settings/profile?tab=branding")}
        className="mt-4 flex items-center gap-2 bg-[#00D26A] hover:bg-[#00B95D] text-white px-6 py-3 rounded-xl font-bold shadow-sm transition-all"
      >
        Go to Company Branding <ArrowRight size={16} />
      </button>
    </div>
  );
}
