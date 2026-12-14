import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/useSession";
import { DEMO_CUSTOMER, DEMO_STAFF } from "@shared/const";
import { cn } from "@/lib/utils";

type RoleTab = "customer" | "staff";

export default function Login() {
  const search = useSearch();
  const next = new URLSearchParams(search).get("next");
  const [, navigate] = useLocation();
  const { user, login } = useSession();

  const [tab, setTab] = useState<RoleTab>("customer");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(next || (user.role === "staff" ? "/ops" : "/dashboard"));
  }, [user, next, navigate]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    login.mutate(
      { phone, pin },
      {
        onSuccess: (data) => {
          navigate(next || (data.user.role === "staff" ? "/ops" : "/dashboard"));
        },
        onError: (mutationError) => setError(mutationError.message),
      },
    );
  };

  const fillDemo = (role: RoleTab) => {
    const account = role === "staff" ? DEMO_STAFF : DEMO_CUSTOMER;
    setTab(role);
    setPhone(account.phone);
    setPin(account.pin);
    setError(null);
  };

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink p-10 text-paper lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 red-glow" />
        <div className="relative">
          <Link href="/">
            <Logo variant="light" />
          </Link>
        </div>
        <div className="relative max-w-md">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/50">
            Airtel Money · Digital credit
          </p>
          <h1 className="mt-4 font-display text-[42px] font-bold leading-[1.02] tracking-[-0.04em]">
            Your limit, your schedule, your dashboard.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-paper/65">
            Sign in to track an application, view an active loan or settle your next installment
            straight from your wallet.
          </p>
        </div>
        <div className="relative rounded-xl border border-white/15 bg-white/[0.06] p-5">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/50">Demo access</p>
          <div className="mt-3 space-y-2 text-[12.5px] text-paper/75">
            <p>
              Customer · <span className="font-mono">{DEMO_CUSTOMER.phone}</span> · PIN{" "}
              <span className="font-mono">{DEMO_CUSTOMER.pin}</span>
            </p>
            <p>
              Staff · <span className="font-mono">{DEMO_STAFF.phone}</span> · PIN{" "}
              <span className="font-mono">{DEMO_STAFF.pin}</span>
            </p>
          </div>
        </div>
      </aside>

      <main className="flex flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-[420px]">
          <div className="lg:hidden">
            <Link href="/">
              <Logo />
            </Link>
          </div>

          <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground lg:mt-0">
            Sign in
          </p>
          <h2 className="mt-2 font-display text-[30px] font-bold tracking-[-0.03em]">Welcome back.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Use the number registered on your Airtel line.
          </p>

          <div className="mt-7 grid grid-cols-2 gap-1 rounded-full bg-ink/[0.06] p-1">
            {(["customer", "staff"] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setTab(role)}
                className={cn(
                  "rounded-full px-4 py-2 text-[13px] font-semibold transition-colors",
                  tab === role ? "bg-ink text-paper" : "text-ink/60 hover:text-ink",
                )}
              >
                {role === "customer" ? "Customer" : "Staff"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="phone" className="eyebrow text-muted-foreground">
                Airtel Money number
              </label>
              <input
                id="phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="07XX XXX XXX"
                inputMode="tel"
                autoComplete="tel"
                required
                className="tnum mt-2 h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[15px] focus:border-ink focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pin" className="eyebrow text-muted-foreground">
                PIN
              </label>
              <div className="relative mt-2">
                <input
                  id="pin"
                  type={showPin ? "text" : "password"}
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="••••"
                  inputMode="numeric"
                  autoComplete="current-password"
                  required
                  className="tnum h-12 w-full rounded-lg border border-ink/20 bg-white px-4 pr-12 text-[15px] tracking-[0.3em] focus:border-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-ink"
                  aria-label={showPin ? "Hide PIN" : "Show PIN"}
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-brand/25 bg-brand/[0.06] px-3 py-2 text-[13px] text-brand-deep">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={login.isPending}
              className="h-12 w-full rounded-full bg-brand text-[14px] font-semibold hover:bg-brand-deep"
            >
              {login.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  {tab === "staff" ? "Sign in to operations" : "Sign in"}
                  <ArrowRight className="ml-1 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <Link href="/register" className="font-semibold text-ink underline-offset-4 hover:underline">
              Create an account
            </Link>
            <Link href="/track" className="text-muted-foreground underline-offset-4 hover:underline">
              Track without signing in
            </Link>
          </div>

          <div className="mt-8 rounded-xl border border-dashed border-ink/20 p-4">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              <ShieldCheck className="h-3 w-3" /> Try the demo
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => fillDemo("customer")}
                className="flex-1 rounded-lg border border-ink/15 bg-white px-3 py-2 text-left text-[12px] hover:border-ink/40"
              >
                <span className="block font-semibold">Customer</span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {DEMO_CUSTOMER.phone} / {DEMO_CUSTOMER.pin}
                </span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("staff")}
                className="flex-1 rounded-lg border border-ink/15 bg-white px-3 py-2 text-left text-[12px] hover:border-ink/40"
              >
                <span className="block font-semibold">Staff</span>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {DEMO_STAFF.phone} / {DEMO_STAFF.pin}
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
