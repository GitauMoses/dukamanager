import Link from "next/link";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default function Page() {
  async function doSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  const items = [
    { href: "/family", label: "Family consumption" },
    { href: "/reports", label: "Reports" },
    { href: "/settings", label: "Settings" },
  ];

  return (
    <div className="pt-8 max-w-md">
      <h1 className="display text-5xl tracking-tightest mb-10">More.</h1>
      <ul className="hairline-t">
        {items.map((i) => (
          <li key={i.href} className="hairline-b">
            <Link
              href={i.href}
              className="flex items-center justify-between py-5 text-base hover:text-[var(--fg)] transition-colors group"
            >
              <span className="lowercase tracking-tight">{i.label}</span>
              <span className="text-muted group-hover:translate-x-1 transition-transform">
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <form action={doSignOut} className="mt-10">
        <Button variant="outline" type="submit" className="w-full">
          Sign out
        </Button>
      </form>
    </div>
  );
}
