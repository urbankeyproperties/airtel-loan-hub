import { Link } from "wouter";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  LayoutDashboard,
  Loader2,
  Plus,
  ReceiptText,
  Search,
  Smartphone,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { StageTracker, EmptyState } from "@/components/ApplicationTimeline";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { useRequireUser } from "@/hooks/useRequireUser";
import { kes, formatDate, percent, timeAgo } from "@/lib/format";
import { formatPhone } from "@shared/eligibility";
import type { LoanStatus } from "@shared/status";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/apply", label: "Apply", icon: Plus },
  { href: "/track", label: "Track", icon: Search },
];

export default function Dashboard() {
  const { user, loading } = useRequireUser("customer");
  const utils = trpc.useUtils();
  const dashboard = trpc.loans.dashboard.useQuery(undefined, { enabled: Boolean(user) });

  const repay = trpc.loans.repay.useMutation({
    onSuccess: () => {
      toast.success("Repayment received", { description: "Your next installment is settled." });
      utils.loans.dashboard.invalidate();
      utils.loans.notifications.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <Loader2 className="h-6 w-6 animate-spin text-ink/40" />
      </div>
    );
  }

  const data = dashboard.data;
  const activeLoan = data?.activeLoan ?? null;
  const activeRepayments = data?.activeRepayments ?? [];
  const paid = activeRepayments.filter((row) => row.status === "paid");
  const nextDue = activeRepayments.find((row) => row.status === "due") ?? null;
  const outstanding = data?.outstanding ?? 0;

  return (
    <AppShell nav={NAV}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted-foreground">
            {formatDate(new Date(), "EEEE, d MMMM")}
          </p>
          <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.04em] sm:text-[38px]">
            Habari, {user.fullName.split(" ")[0]}.
          </h1>
        </div>
        <Button asChild className="rounded-full bg-brand px-6 py-5 text-[14px] font-semibold hover:bg-brand-deep">
          <Link href="/apply">
            <Plus className="mr-1 h-4 w-4" /> New application
          </Link>
        </Button>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-ink/15 bg-white p-6">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
              Airtel Money wallet
            </p>
            <Smartphone className="h-4 w-4 text-ink/40" />
          </div>
          <p className="tnum mt-3 font-display text-[32px] font-bold leading-none tracking-[-0.04em]">
            {kes(user.walletBalance)}
          </p>
          <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{formatPhone(user.phone)}</p>

          <div className="mt-6 border-t border-ink/10 pt-4">
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                Credit limit
              </p>
              <p className="tnum text-[13px] font-semibold">{kes(user.creditLimit)}</p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${Math.max(4, percent(user.creditScore - 300, 550))}%` }}
              />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
              <BadgeCheck className="h-3.5 w-3.5 text-[#0F7A4F]" />
              Score {user.creditScore} · {user.tenureMonths} months on Airtel
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-ink p-6 text-paper lg:col-span-2">
          {activeLoan ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/45">
                    Active loan · {activeLoan.reference}
                  </p>
                  <p className="mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.04em]">
                    {kes(outstanding)}
                  </p>
                  <p className="mt-1.5 text-[12.5px] text-paper/55">
                    outstanding of {kes(activeLoan.totalRepayable)} · {activeLoan.termMonths} months
                  </p>
                </div>
                {nextDue ? (
                  <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-paper/45">Next due</p>
                    <p className="tnum mt-1 font-display text-lg font-semibold">{kes(nextDue.amount)}</p>
                    <p className="text-[11px] text-paper/50">{formatDate(nextDue.dueDate, "d MMM yyyy")}</p>
                  </div>
                ) : (
                  <span className="rounded-full bg-[#0F7A4F] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em]">
                    Fully repaid
                  </span>
                )}
              </div>

              <div className="mt-6">
                <div className="flex justify-between text-[10.5px] text-paper/50">
                  <span className="font-mono uppercase tracking-[0.12em]">Repayment progress</span>
                  <span>
                    {paid.length} of {activeRepayments.length} paid
                  </span>
                </div>
                <div className="mt-2 flex gap-1">
                  {activeRepayments.map((row) => (
                    <div
                      key={row.id}
                      className={`h-2 flex-1 rounded-full ${
                        row.status === "paid" ? "bg-brand" : "bg-white/15"
                      }`}
                      title={`Installment ${row.installmentNo}: ${kes(row.amount)} · ${row.status}`}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {nextDue && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        className="rounded-full bg-brand px-5 py-4 text-[13px] font-semibold hover:bg-brand-deep"
                        disabled={repay.isPending}
                      >
                        {repay.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Repay {kes(nextDue.amount)}</>}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Pay installment {nextDue.installmentNo}?</AlertDialogTitle>
                        <AlertDialogDescription>
                          {kes(nextDue.amount)} will be taken from your Airtel Money wallet
                          ({formatPhone(user.phone)}) and applied to loan {activeLoan.reference}.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Not now</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-brand hover:bg-brand-deep"
                          onClick={() => repay.mutate({ applicationId: activeLoan.id })}
                        >
                          Pay now
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
                <Link
                  href={`/dashboard/applications/${activeLoan.reference}`}
                  className="text-[12.5px] font-semibold text-paper/70 underline-offset-4 hover:text-paper hover:underline"
                >
                  View loan schedule
                </Link>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col justify-between">
              <div>
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/45">
                  No active loan
                </p>
                <p className="mt-2 max-w-md font-display text-[26px] font-semibold leading-tight tracking-[-0.03em]">
                  Your limit is {kes(user.creditLimit)}. Put it to work.
                </p>
                <p className="mt-2 max-w-md text-[13px] leading-relaxed text-paper/55">
                  Choose Express for a 30-day bridge, Flex for working capital or Plus for larger
                  projects.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild className="rounded-full bg-brand px-5 py-4 text-[13px] font-semibold hover:bg-brand-deep">
                  <Link href="/apply">
                    Apply for a loan <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-full border-white/25 bg-transparent px-5 py-4 text-[13px] font-semibold text-paper hover:bg-white/10 hover:text-paper"
                >
                  <Link href="/eligibility">Review your limit</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <section>
          <div className="flex items-end justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight">Applications</h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {data?.applications.length ?? 0} total
            </span>
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border border-ink/15 bg-white">
            {dashboard.isLoading && (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-5 w-5 animate-spin text-ink/30" />
              </div>
            )}
            {data && data.applications.length === 0 && (
              <div className="p-6">
                <EmptyState
                  title="No applications yet"
                  body="When you apply, every stage shows up here with the analyst's notes."
                  action={
                    <Button asChild size="sm" className="rounded-full bg-ink text-paper hover:bg-ink/85">
                      <Link href="/apply">Start an application</Link>
                    </Button>
                  }
                />
              </div>
            )}
            {data?.applications.map((application) => (
              <Link
                key={application.id}
                href={`/dashboard/applications/${application.reference}`}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 px-5 py-4 last:border-b-0 hover:bg-paper/60"
              >
                <div className="min-w-[150px]">
                  <p className="font-mono text-[10.5px] tracking-[0.06em] text-muted-foreground">
                    {application.reference}
                  </p>
                  <p className="mt-0.5 font-display text-[15px] font-semibold">
                    {kes(application.amount)}{" "}
                    <span className="text-[12px] font-normal text-muted-foreground">
                      · {application.termMonths} mo
                    </span>
                  </p>
                  <p className="text-[11.5px] capitalize text-muted-foreground">
                    {application.product} · {formatDate(application.createdAt, "d MMM yyyy")}
                  </p>
                </div>
                <div className="hidden w-[160px] sm:block">
                  <StageTracker status={application.status as LoanStatus} />
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={application.status as LoanStatus} />
                  <ArrowUpRight className="h-4 w-4 text-ink/40" />
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-10">
            <h2 className="font-display text-xl font-semibold tracking-tight">Repayment history</h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-ink/15 bg-white">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-ink/10 bg-paper/60 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="px-5 py-3 font-medium">Loan</th>
                    <th className="px-5 py-3 font-medium">Installment</th>
                    <th className="px-5 py-3 font-medium">Due</th>
                    <th className="px-5 py-3 font-medium">Amount</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.repayments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                        Repayments appear here once a loan is disbursed.
                      </td>
                    </tr>
                  )}
                  {data?.repayments.map(({ repayment, application }) => (
                    <tr key={repayment.id} className="border-b border-ink/[0.07] last:border-b-0">
                      <td className="px-5 py-3 font-mono text-[11.5px]">{application.reference}</td>
                      <td className="px-5 py-3 text-muted-foreground">{repayment.installmentNo}</td>
                      <td className="px-5 py-3">{formatDate(repayment.dueDate, "d MMM yyyy")}</td>
                      <td className="tnum px-5 py-3 font-medium">{kes(repayment.amount)}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] ${
                            repayment.status === "paid"
                              ? "bg-[#0F7A4F]/10 text-[#0F7A4F]"
                              : "bg-ink/[0.06] text-ink/70"
                          }`}
                        >
                          {repayment.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-ink/15 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Alerts</h2>
              <ReceiptText className="h-4 w-4 text-ink/40" />
            </div>
            <ul className="mt-4 space-y-3">
              {(data?.notifications ?? []).length === 0 && (
                <li className="text-[12.5px] text-muted-foreground">
                  No alerts yet. We notify you at every stage of an application.
                </li>
              )}
              {data?.notifications.slice(0, 5).map((item) => (
                <li key={item.id} className="border-l-2 border-brand/60 pl-3">
                  <p className="text-[12.5px] font-semibold leading-snug">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">{item.body}</p>
                  <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground/70">
                    {timeAgo(item.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-ink/15 bg-sand/50 p-5">
            <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" /> Repayment tip
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink/75">
              Keep at least one installment in your Airtel Money wallet a day before the due date.
              On-time payments raise your limit by up to 15% after three cycles.
            </p>
            <Link
              href="/calculator"
              className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink underline-offset-4 hover:underline"
            >
              Plan the next loan <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-ink/15 bg-white p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5">
              <Wallet className="h-4 w-4 text-ink/60" />
            </span>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Need a different amount? Your limit is reviewed every month from wallet activity.
            </p>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
