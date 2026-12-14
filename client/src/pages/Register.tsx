import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, Loader2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/useSession";

export default function Register() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const next = new URLSearchParams(search).get("next") || "/dashboard";
  const { user, register } = useSession();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(user.role === "staff" ? "/ops" : next);
  }, [user, navigate, next]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (pin !== confirm) {
      setError("The two PINs do not match.");
      return;
    }
    register.mutate(
      { fullName, phone, pin },
      {
        onSuccess: () => navigate(next),
        onError: (mutationError) => setError(mutationError.message),
      },
    );
  };

  return (
    <div className="min-h-screen bg-paper">
      <div className="container flex h-[72px] items-center justify-between">
        <Link href="/">
          <Logo />
        </Link>
        <Link href="/login" className="text-[13px] font-semibold underline-offset-4 hover:underline">
          Already have an account? Sign in
        </Link>
      </div>

      <main className="container grid gap-12 py-10 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div className="order-2 lg:order-1">
          <p className="eyebrow text-brand">New account</p>
          <h1 className="mt-3 max-w-lg font-display text-[38px] font-bold leading-[1.02] tracking-[-0.04em] sm:text-[50px]">
            One account. Every loan, repayment and alert in one place.
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
            Register with your Airtel Money number to see your limit, apply for a loan and follow
            every decision without calling anyone.
          </p>
          <ul className="mt-8 space-y-3 text-[14px] text-ink/80">
            {[
              "Limit calculated from your wallet activity",
              "Documents uploaded once, reused on future loans",
              "Instant alerts at every stage of your application",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="order-1 rounded-2xl border border-ink/15 bg-white p-6 sm:p-8 lg:order-2">
          <h2 className="font-display text-xl font-semibold">Create your account</h2>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="Full name" htmlFor="fullName">
              <input
                id="fullName"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="As written on your ID"
                required
                minLength={3}
                className="h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[15px] focus:border-ink focus:outline-none"
              />
            </Field>
            <Field label="Airtel Money number" htmlFor="regPhone">
              <input
                id="regPhone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="07XX XXX XXX"
                inputMode="tel"
                required
                className="tnum h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[15px] focus:border-ink focus:outline-none"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Create a PIN" htmlFor="regPin">
                <input
                  id="regPin"
                  type="password"
                  value={pin}
                  onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="4–6 digits"
                  inputMode="numeric"
                  required
                  className="tnum h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[15px] tracking-[0.2em] focus:border-ink focus:outline-none"
                />
              </Field>
              <Field label="Confirm PIN" htmlFor="regConfirm">
                <input
                  id="regConfirm"
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Repeat PIN"
                  inputMode="numeric"
                  required
                  className="tnum h-12 w-full rounded-lg border border-ink/20 bg-white px-4 text-[15px] tracking-[0.2em] focus:border-ink focus:outline-none"
                />
              </Field>
            </div>

            {error && (
              <p className="rounded-lg border border-brand/25 bg-brand/[0.06] px-3 py-2 text-[13px] text-brand-deep">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={register.isPending}
              className="h-12 w-full rounded-full bg-brand text-[14px] font-semibold hover:bg-brand-deep"
            >
              {register.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Create account <ArrowRight className="ml-1 h-4 w-4" />
                </>
              )}
            </Button>
            <p className="text-center text-[11.5px] leading-relaxed text-muted-foreground">
              By continuing you agree to the loan terms, the Data Protection Act and a soft check of
              your Airtel Money activity.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="eyebrow text-muted-foreground">
        {label}
      </label>
      <div className="mt-2">{children}</div>
    </div>
  );
}
