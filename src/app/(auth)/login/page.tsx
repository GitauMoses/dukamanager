import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAppSettings } from "@/lib/settings";

export default async function LoginPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const [session, settings] = await Promise.all([auth(), getAppSettings()]);
  if (session?.user) redirect("/");
  const shopName = settings.shopName;

  async function login(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    try {
      await signIn("credentials", { email, password, redirectTo: "/" });
    } catch (err) {
      const e = err as { digest?: string };
      if (e?.digest?.startsWith("NEXT_REDIRECT")) throw err;
      redirect("/login?error=invalid");
    }
  }

  return (
    <div className="min-h-dvh grid lg:grid-cols-2">
      {/* Left — editorial mark, lime full-bleed on desktop */}
      <aside className="relative hidden lg:flex flex-col justify-between p-10 accent-bg overflow-hidden">
        <div className="relative z-10 flex items-center gap-2 text-sm font-medium">
          <span className="h-2 w-2 rounded-full bg-ink-900" />
          <span>{shopName.toLowerCase()} — manager</span>
        </div>
        <div className="relative z-10 space-y-6">
          <h2 className="display text-[12vw] leading-[0.85] tracking-tightest">
            Run the<br />
            <em className="not-italic font-serif">shop.</em>
            <br />
            Keep the<br />
            <em>profit.</em>
          </h2>
          <p className="max-w-sm text-sm text-ink-700/80">
            One login for the family. Sales, stock, M-PESA, and credit — on every
            phone, online or off.
          </p>
        </div>
        <div className="relative z-10 flex items-end justify-between text-[11px] uppercase tracking-[0.2em] text-ink-700/70">
          <span>Nairobi · EAT</span>
          <span>v0.1 · M1</span>
        </div>
        {/* corner ornament */}
        <svg
          className="absolute -right-32 -bottom-32 h-[480px] w-[480px] opacity-20"
          viewBox="0 0 200 200"
          aria-hidden
        >
          <circle cx="100" cy="100" r="98" fill="none" stroke="currentColor" />
          <circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" />
          <circle cx="100" cy="100" r="46" fill="none" stroke="currentColor" />
        </svg>
      </aside>

      {/* Right — minimal form */}
      <main className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-sm space-y-10">
          <div className="lg:hidden flex items-center gap-2 text-sm font-medium">
            <span className="h-2 w-2 rounded-full accent-bg" />
            <span>{shopName.toLowerCase()} — manager</span>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
              Sign in
            </p>
            <h1 className="display text-5xl tracking-tightest">
              Welcome <em>back</em>.
            </h1>
          </div>

          <form action={login} className="space-y-7">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-muted">
              <input
                type="checkbox"
                name="remember"
                defaultChecked
                className="h-4 w-4 rounded border-ink-500 accent-lime-500"
              />
              Remember this device
            </label>
            {searchParams?.error && (
              <p className="text-sm text-clay-500">Invalid email or password.</p>
            )}
            <Button type="submit" size="lg" className="w-full">
              Continue →
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
