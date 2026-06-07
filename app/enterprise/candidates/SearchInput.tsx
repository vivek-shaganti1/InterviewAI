"use client";
import React, { useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";

export default function SearchInput() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [val, setVal] = useState(searchParams.get("q") || "");
  const [, startTransition] = useTransition();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (val) {
      params.set("q", val);
    } else {
      params.delete("q");
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <form onSubmit={handleSearch} className="relative">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-fg/40" />
      <input
        type="text"
        placeholder="Search candidates..."
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="w-64 bg-brand-fg/5 border border-brand-fg/10 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-accent-green transition-colors"
      />
    </form>
  );
}
