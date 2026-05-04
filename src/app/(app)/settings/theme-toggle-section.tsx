"use client";

import { useTheme } from "next-themes";

export function ThemeToggleSection() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="flex gap-2">
      {(["light", "dark", "system"] as const).map((t) => (
        <button key={t} type="button" onClick={() => setTheme(t)}
          className={`rounded-full px-4 py-2 text-sm border transition-colors ${theme === t ? "accent-bg border-transparent" : "hairline hover:surface"}`}
        >
          {t.charAt(0).toUpperCase() + t.slice(1)}
        </button>
      ))}
    </div>
  );
}
