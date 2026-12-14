import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, Loader2, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { Reveal } from "@/components/Reveal";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { kes } from "@/lib/format";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";

export default function Eligibility() {
  const search = useSearch();
  const initialPhone = new URLSearchParams(search).get("phone") ?? "";
  const [, navigate] = useLocation();
  const { user } = useSession();

  const [phone, setPhone] = useState(initialPhone || (user?.role === "customer" ? user.phone : ""));
  const [submitted, setSubmitted] = useState(initialPhone);

  useEffect(() => {
    if (initialPhone) setSubmitted(initialPhone);
  }, [initialPhone]);

  const eligibility = trpc.loans.eligibility.useQuery(
    { phone: submitted },
    { enabled: Boolean(submitted), retry: false },
  );

  const check = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(phone);
    navigate(`/eligibility?phone=${encodeURIComponent(phone)}`, { replace: true });
  };

  const data = eligibility.data;
  const profile = data?.profile;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden border-b border-ink/10 bg-ink text-paper">
          <div className="absolute inset-0 red-glow opacity-90" />
          <div className="absolute inset-0 grid-paper opacity-[0.06]" />
          <div className="container relative grid gap-10 py-14 lg:grid-cols-[1fr_0.9fr] lg:items-end lg:py-20">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/50">
                Eligibility · 60-second check
              </p>
              <h1 className="mt-4 font-display text-[38px] font-bold leading-[1] tracking-[-0.045em] sm:text-[54px]">
                Your limit, before you ask.
              </h1>
              <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-paper/65">
                We price your limit from Airtel Money activity — deposits, airtime and time on the
                network. No forms, no queues, no mark on your credit file.
              </p>
            </div>

            <form onSubmit={check} className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur">
              <label htmlFor="check-phone" className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/55">
                Airtel Money number
              </label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="check-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="07XX XXX XXX"
                  inputMode="tel"
                  required
                  className="tnum h-12 w-full rounded-full border border-white/25 bg-ink/40 px-5 text-[15px] text-paper placeholder:text-paper/40 focus:border-white focus:outline-none"
                />
                <Button
                  type="submit"
                  disabled={eligibility.isFetching}
                  className="h-12 shrink-0 rounded-full bg-brand px-6 text-[14px] font-semibold hover:bg-brand-deep"
                >
                  {eligibility.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check limit"}
                </Button>
              </div>
              <p className="mt-3 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-paper/40">
                <ShieldCheck className="h-3 w-3" /> Illustrative limit · final offer confirmed at review
              </p>
            </form>
          </div>
        </section>

        <section className="container py-14">
          {eligibility.isError && (
            <div className="rounded-xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-[14px] text-brand-deep">
              {eligibility.error.message}
            </div>
          )}

          {!submitted && !eligibility.isError && <Intro />}

          {submitted && profile && data && (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <Reveal>
                <div className="rounded-2xl border border-ink bg-white p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="eyebrow text-muted-foreground">Estimated credit limit</p>
                      <p className="mt-2 font-display text-[46px] font-bold leading-none tracking-[-0.045em] sm:text-[58px]">
                        {kes(profile.creditLimit)}
                      </p>
                      <p className="mt-2 text-[13px] text-muted-foreground">
                        for <span className="font-mono">{data.phone}</span> · {profile.band} band
                      </p>
                    </div>
                    <ScoreDial score={profile.creditScore} />
                  </div>

                  <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-ink/15 bg-ink/15 sm:grid-cols-3">
                    {[
                      { label: "Wallet balance", value: kes(profile.walletBalance) },
                      { label: "Monthly inflow", value: kes(profile.monthlyInflow) },
                      { label: "On Airtel", value: `${profile.tenureMonths} months` },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-paper/70 p-4">
                        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                          {stat.label}
                        </p>
                        <p className="tnum mt-1.5 font-display text-[17px] font-semibold">{stat.value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Button asChild className="rounded-full bg-brand px-6 py-5 text-[14px] font-semibold hover:bg-brand-deep">
                      <Link href="/apply">
                        Apply for a loan <ArrowRight className="ml-1 h-4 w-4" />
                      </Link>
                    </Button>
                    <button
                      type="button"
                      onClick={() => eligibility.refetch()}
                      className="flex items-center gap-1.5 text-[13px] font-semibold text-ink/70 hover:text-ink"
                    >
                      <RefreshCw className={cn("h-3.5 w-3.5", eligibility.isFetching && "animate-spin")} />
                      Re-check
                    </button>
                  </div>
                </div>
              </Reveal>

              <Reveal delay={80}>
                <div className="rounded-2xl border border-ink/15 bg-sand/40 p-6 sm:p-8">
                  <p className="eyebrow text-muted-foreground">What you can take today</p>
                  <ul className="mt-5 space-y-3">
                    {data.offers.map((offer) => (
                      <li
                        key={offer.productId}
                        className="flex items-center justify-between gap-4 rounded-xl border border-ink/12 bg-white px-4 py-3.5"
                      >
                        <div>
                          <p className="font-display text-[15px] font-semibold">{offer.name}</p>
                          <p className="mt-0.5 text-[12px] text-muted-foreground">
                            {offer.available
                              ? `Up to ${kes(offer.available)} · ${offer.terms.join(", ")} mo`
                              : `Starts at ${kes(offer.minAmount)} — above your limit today`}
                          </p>
                        </div>
                        {offer.available ? (
                          <Link
                            href={`/apply?product=${offer.productId}&amount=${Math.min(offer.available, offer.maxAmount)}`}
                            className="shrink-0 rounded-full border border-ink/20 px-3 py-1.5 text-[11.5px] font-semibold hover:border-ink hover:bg-ink hover:text-paper"
                          >
                            Apply
                          </Link>
                        ) : (
                          <span className="shrink-0 rounded-full bg-ink/[0.06] px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                            Locked
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
                    <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    Repayments are scheduled against your Airtel Money balance. Keep your wallet active
                    and your limit grows with every on-time installment.
                  </p>
                </div>
              </Reveal>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function ScoreDial({ score }: { score: number }) {
  const min = 300;
  const max = 850;
  const ratio = Math.min(1, Math.max(0, (score - min) / (max - min)));
  const length = 251; // half circumference for r=80
  return (
    <div className="w-[150px]">
      <svg viewBox="0 0 200 116" className="w-full">
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#EDE7DE" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M20 100 A80 80 0 0 1 180 100"
          fill="none"
          stroke="#E40000"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${ratio * length} ${length}`}
        />
        <text x="100" y="86" textAnchor="middle" className="fill-ink" style={{ font: "700 30px Sora, sans-serif" }}>
          {score}
        </text>
        <text x="100" y="106" textAnchor="middle" className="fill-[#6B6560]" style={{ font: "600 9px Inter, sans-serif", letterSpacing: "0.14em" }}>
          CREDIT SCORE
        </text>
      </svg>
    </div>
  );
}

function Intro() {
  const items = [
    {
      title: "Wallet activity",
      body: "Deposits, airtime and bill payments over the last 12 months — the same signals an analyst uses.",
    },
    {
      title: "Time on the network",
      body: "How long your Airtel line has been active, and whether it has stayed in good standing.",
    },
    {
      title: "Repayment record",
      body: "Loans you have taken and settled here. Every on-time installment raises your ceiling.",
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
      <Reveal>
        <div>
          <p className="eyebrow text-brand">How the limit works</p>
          <h2 className="mt-3 font-display text-[30px] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[38px]">
            Three signals. One number.
          </h2>
          <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted-foreground">
            Enter your number above to see the limit Airtel Money activity already supports. Checking
            never affects your score.
          </p>
        </div>
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-3">
        {items.map((item, index) => (
          <Reveal key={item.title} delay={index * 70}>
            <div className="h-full rounded-xl border border-ink/15 bg-white p-5">
              <span className="font-mono text-[10px] tracking-[0.16em] text-brand">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 font-display text-[15px] font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{item.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
