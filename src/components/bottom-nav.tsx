"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { navItems } from "./nav-items";

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    navItems.forEach(({ href }) => router.prefetch(href));
  }, [router]);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 md:hidden border-t hairline"
         style={{ background: "var(--bg-elev)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-stretch h-16">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-wide uppercase transition-colors",
                active
                  ? "text-[var(--accent)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <div className={cn(
                "h-8 w-8 flex items-center justify-center rounded-xl transition-all",
                active ? "accent-bg" : ""
              )}>
                <Icon className={cn("h-5 w-5", active ? "text-[var(--accent-fg)]" : "")} aria-hidden />
              </div>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
