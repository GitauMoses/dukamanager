"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { navItems } from "./nav-items";

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  // Eagerly prefetch every nav route so tapping is instant
  useEffect(() => {
    navItems.forEach(({ href }) => router.prefetch(href));
  }, [router]);
  return (
    <nav className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-0.5 rounded-full border hairline surface px-1.5 py-1.5 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:hidden">
      {navItems.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(href + "/");
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={cn(
              "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-medium transition-all",
              active
                ? "accent-bg"
                : "text-muted hover:text-[var(--fg)]"
            )}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {active && <span className="lowercase">{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
