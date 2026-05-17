import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { theme, toggleTheme, switchable } = useTheme();
  if (!switchable || !toggleTheme) return null;

  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative flex items-center h-7 w-[52px] rounded-full p-[3px] shrink-0",
        "border transition-colors duration-300 ease-in-out",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        isDark
          ? "bg-indigo-950 border-indigo-700/60 focus-visible:ring-indigo-500 focus-visible:ring-offset-gray-900"
          : "bg-amber-50  border-amber-300/70 focus-visible:ring-amber-400  focus-visible:ring-offset-white",
        className
      )}
    >
      {/* Sun icon — visible in light mode */}
      <Sun
        aria-hidden
        className={cn(
          "absolute left-[5px] size-3.5 transition-all duration-200 text-amber-500",
          isDark ? "opacity-0 scale-50" : "opacity-100 scale-100"
        )}
      />

      {/* Moon icon — visible in dark mode */}
      <Moon
        aria-hidden
        className={cn(
          "absolute right-[5px] size-3.5 transition-all duration-200 text-indigo-300",
          isDark ? "opacity-100 scale-100" : "opacity-0 scale-50"
        )}
      />

      {/* Sliding thumb */}
      <span
        aria-hidden
        className={cn(
          "size-[22px] rounded-full z-10 transition-all duration-300 shadow-sm",
          "ease-[cubic-bezier(0.34,1.56,0.64,1)]",
          isDark
            ? "translate-x-[24px] bg-indigo-900 shadow-black/40"
            : "translate-x-0      bg-white      shadow-amber-300/60"
        )}
      />
    </button>
  );
}
