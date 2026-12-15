import { useState } from "react";
import { Link, useSearch } from "wouter";
import { ArrowRight, Loader2, Search } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import {
  ApplicationTimeline,
  StageTracker,
} from "@/components/ApplicationTimeline";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { kes, formatDate } from "@/lib/format";
import type { LoanStatus } from "@shared/status";

export default function Track() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [reference, setReference] = useState(params.get("reference") ?? "");
  const [phone, setPhone] = useState(params.get("phone") ?? "");
  const [query, setQuery] = useState<{
    reference: string;
    phone: string;
  } | null>(
    params.get("reference") && params.get("phone")
      ? {
          reference: params.get("reference") as string,
          phone: params.get("phone") as string,
        }
      : null
  );

  const result = trpc.loans.track.useQuery(
    query ?? { reference: "", phone: "" },
    {
      enabled: Boolean(query),
      retry: false,
    }
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setQuery({ reference: reference.trim().toUpperCase(), phone });
  };

  const data = result.data;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main>
        <section className="border-b border-ink/10 bg-ink text-paper">
          <div className="container grid gap-8 py-12 lg:grid-cols-[1fr_0.9fr] lg:items-end lg:py-16">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-paper/50">
                Application tracker
              </p>
              <h1 className="mt-3 font-display text-[38px] font-bold leading-[1] tracking-[-0.045em] sm:text-[50px]">
                Where is my loan?
              </h1>
              <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-paper/60">
                Enter your reference number and the Airtel Money number you
                applied with. No sign-in needed.
              </p>
            </div>

            <form
              onSubmit={submit}
              className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="reference"
                    className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/55"
                  >
                    Application reference
                  </label>
                  <input
                    id="reference"
                    value={reference}
                    onChange={event =>
                      setReference(event.target.value.toUpperCase())
                    }
                    placeholder="AL-XXXXXXXX"
                    className="mt-2 h-12 w-full rounded-lg border border-white/25 bg-ink/40 px-4 font-mono text-[15px] tracking-[0.08em] text-paper placeholder:text-paper/35 focus:border-white focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="track-phone"
                    className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/55"
                  >
                    Airtel Money number
                  </label>
                  <input
                    id="track-phone"
                    value={phone}
                    onChange={event => setPhone(event.target.value)}
                    placeholder="07XX XXX XXX"
                    inputMode="tel"
                    className="tnum mt-2 h-12 w-full rounded-lg border border-white/25 bg-ink/40 px-4 text-[15px] text-paper placeholder:text-paper/35 focus:border-white focus:outline-none"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    type="submit"
                    disabled={result.isFetching}
                    className="h-12 w-full rounded-full bg-brand text-[14px] font-semibold hover:bg-brand-deep"
                  >
                    {result.isFetching ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Search className="mr-1.5 h-4 w-4" /> Track
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </section>

        <section className="container py-12">
          {result.isError && (
            <div className="rounded-xl border border-brand/25 bg-brand/[0.05] px-5 py-4 text-[14px] text-brand-deep">
              {result.error.message}
            </div>
          )}

          {!data && !result.isError && (
            <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-ink/20 bg-white/60 p-8 text-center">
              <p className="font-display text-lg font-semibold">
                Your application reference is on the confirmation screen
              </p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                Use the application reference shown after you submit your
                application. Keep this page open to see secure review updates.
              </p>
              <Button
                asChild
                variant="outline"
                className="mt-5 rounded-full border-ink/25"
              >
                <Link href="/apply">Start an application</Link>
              </Button>
            </div>
          )}

          {data && (
            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
              <div className="rounded-2xl border border-ink/15 bg-white p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      {data.reference}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
                      {data.product.name} · {kes(data.amount)}
                    </h2>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      {data.applicant} · applied{" "}
                      {formatDate(data.submittedAt, "d MMM yyyy")}
                    </p>
                  </div>
                  <StatusBadge status={data.status as LoanStatus} />
                </div>

                <div className="mt-6">
                  <StageTracker status={data.status as LoanStatus} />
                </div>

                <p className="mt-5 rounded-lg bg-paper/70 px-4 py-3 text-[13px] leading-relaxed text-ink/80">
                  {data.statusMeta.description}
                </p>

                {data.decisionNote && data.status === "declined" && (
                  <div className="mt-4 rounded-lg border border-brand/20 bg-brand/[0.05] px-4 py-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-brand">
                      Decision note
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink/80">
                      {data.decisionNote}
                    </p>
                  </div>
                )}

                <div className="mt-8">
                  <p className="eyebrow text-muted-foreground">Activity</p>
                  <div className="mt-4">
                    <ApplicationTimeline events={data.events} />
                  </div>
                </div>
              </div>

              <aside className="space-y-4">
                <div className="rounded-2xl bg-ink p-6 text-paper">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-paper/45">
                    Loan summary
                  </p>
                  <p className="mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.04em]">
                    {kes(data.monthlyPayment)}
                    <span className="ml-1 text-[12px] font-medium text-paper/50">
                      /mo
                    </span>
                  </p>
                  <dl className="mt-5 space-y-2 border-t border-white/15 pt-4 text-[12.5px]">
                    <div className="flex justify-between">
                      <dt className="text-paper/55">Principal</dt>
                      <dd className="tnum">{kes(data.amount)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-paper/55">Term</dt>
                      <dd>{data.termMonths} months</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-paper/55">Total repayable</dt>
                      <dd className="tnum">{kes(data.totalRepayable)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-paper/55">Disbursed</dt>
                      <dd>
                        {data.disbursedAt
                          ? formatDate(data.disbursedAt)
                          : "Pending"}
                      </dd>
                    </div>
                  </dl>
                </div>

                {data.nextDue && (
                  <div className="rounded-2xl border border-ink/15 bg-white p-5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                      Next repayment
                    </p>
                    <p className="mt-1.5 font-display text-xl font-bold">
                      {kes(data.nextDue.amount)}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      Due {formatDate(data.nextDue.dueDate, "d MMM yyyy")} ·
                      installment {data.nextDue.installmentNo}
                    </p>
                  </div>
                )}

                <div className="rounded-2xl border border-ink/15 bg-white p-5">
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    Need to change something on this application? Call{" "}
                    <span className="font-semibold text-ink">100</span> and
                    quote the application reference to the support desk.
                  </p>
                  <Button
                    asChild
                    variant="outline"
                    className="mt-4 w-full rounded-full border-ink/25 text-[13px]"
                  >
                    <Link href="/apply">
                      Start another application{" "}
                      <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </aside>
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
