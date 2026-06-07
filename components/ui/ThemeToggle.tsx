"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export default function ThemeToggle() {

    const [mounted, setMounted] = useState(false);

    const { theme, setTheme } = useTheme();

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    return (
        <button
            onClick={() =>
                setTheme(theme === "dark" ? "light" : "dark")
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-fg/10 bg-brand-fg/[0.03] hover:bg-brand-fg/[0.08] backdrop-blur-md transition-all duration-300 hover:scale-105 hover:shadow-[0_0_15px_rgba(0,255,135,0.2)] text-brand-fg/70 hover:text-brand-fg"
            aria-label="Toggle theme"
        >

            {theme === "dark" ? (
                <Sun size={18} />
            ) : (
                <Moon size={18} />
            )}

        </button>
    );
}