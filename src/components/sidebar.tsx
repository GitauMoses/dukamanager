"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/cn";
import { navItems } from "./nav-items";

const desktopNav = [
  { href: "/", label: "Today" },
  ...navItems
    .filter((i) => i.href !== "/more")
    .map((i) => ({ href: i.href, label: i.label })),
  { href: "/family", label: "Family" },
  { href: "/reports", label: "Reports" },
  { href: "/settings", label: "Settings" },
];

export function Sidebar({ shopName }: { shopName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    desktopNav.forEach(({ href }) => router.prefetch(href));
  }, [router]);
  return (
    <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-60 md:flex-col md:hairline-r">
      {/* mark */}
      <div className="flex h-16 items-center gap-2.5 px-6">
        <span className="h-2 w-2 rounded-full accent-bg" />
        <span className="text-sm font-medium tracking-tight">
          {shopName.toLowerCase()}
        </span>
      </div>

      <nav className="flex-1 px-3 py-2">
        {desktopNav.map(({ href, label }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "group relative flex items-center justify-between rounded-full px-4 py-2.5 text-sm transition-colors",
                active
                  ? "text-[var(--fg)]"
                  : "text-muted hover:text-[var(--fg)]"
              )}
            >
              <span className="relative z-10 lowercase tracking-tight">
                {label}
              </span>
              {active && (
                <span
                  aria-hidden
                  className="h-1.5 w-1.5 rounded-full accent-bg"
                />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="px-6 py-4 text-[10px] uppercase tracking-[0.2em] text-muted">
        Nairobi · EAT
      </div>
    </aside>
  );
}
