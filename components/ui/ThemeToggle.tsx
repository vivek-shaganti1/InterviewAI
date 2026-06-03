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
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-white/[0.05] backdrop-blur-xl transition hover:scale-105"
        >

            {theme === "dark" ? (
                <Sun size={18} />
            ) : (
                <Moon size={18} />
            )}

        </button>
    );
}