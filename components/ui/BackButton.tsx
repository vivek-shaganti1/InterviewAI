"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  label?: string;
  fallbackRoute?: string;
  className?: string;
}

export function BackButton({ label = "Back", fallbackRoute, className = "" }: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (fallbackRoute) {
      router.push(fallbackRoute);
    } else if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/enterprise/dashboard");
    }
  };

  return (
    <button
      onClick={handleBack}
      className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium transition-all duration-300 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white backdrop-blur-md shadow-sm active:scale-95 ${className}`}
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}
