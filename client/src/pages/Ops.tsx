import { useEffect, useState } from "react";
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ApplicationTimeline } from "@/components/ApplicationTimeline";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc";
import { useRequireUser } from "@/hooks/useRequireUser";
import { kes, formatDate, formatDateTime, timeAgo } from "@/lib/format";
import { formatPhone } from "@shared/eligibility";
import { PRODUCT_MAP } from "@shared/loan";
import type { LoanStatus } from "@shared/status";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | LoanStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "In review" },
  { value: "approved", label: "Approved" },
  { value: "disbursed", label: "Disbursed" },
  { value: "declined", label: "Declined" },
  { value: "closed", label: "Closed" },
];

const NAV = [
  { href: "/ops", label: "Queue", icon: Inbox },
  { href: "/", label: "Public site", icon: ExternalLink },
];

export default function Ops() {
  const { user, loading } = useRequireUser("staff");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(timer);
  }, [search]);

  const queue = trpc.ops.queue.useQuery(
    { status, search: debounced || undefined },
    { enabled: Boolean(user), refetchInterval: 30_000 },
  );
  const stats = trpc.ops.stats.useQuery(undefined, { enabled: Boolean(user), refetchInterval: 30_000 });

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink">
        <Loader2 className="h-6 w-6 animate-spin text-paper/40" />
      </div>
    );
  }

  const rows = queue.data ?? [];
  const kpis = [
    { label: "Awaiting decision", value: stats.data?.awaiting ?? 0, icon: Clock3, tone: "brand" },
    { label: "Approved this month", value: stats.data?.approvedThisMonth ?? 0, icon: CheckCircle2, tone: "moss" },
    { label: "Disbursed this month", value: kes(stats.data?.disbursedThisMonth ?? 0), icon: Banknote, tone: "ink" },
    { label: "Overdue installments", value: stats.data?.overdue ?? 0, icon: ShieldAlert, tone: "amber" },
  ];

  return (
    <AppShell nav={NAV} variant="staff">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted-foreground">Operations desk</p>
          <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.04em] sm:text-[38px]">
            Loan queue
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Signed in as {user.fullName} · decisions are logged against your name.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            queue.refetch();
            stats.refetch();
          }}
          className="rounded-full border-ink/20 text-[13px]"
        >
          <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", queue.isFetching && "animate-spin")} /> Refresh
        </Button>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-2xl border border-ink/15 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                  {kpi.label}
                </p>
                <Icon
                  className={cn(
                    "h-4 w-4",
                    kpi.tone === "brand" && "text-brand",
                    kpi.tone === "moss" && "text-[#0F7A4F]",
                    kpi.tone === "amber" && "text-[#B7791F]",
                    kpi.tone === "ink" && "text-ink/50",
                  )}
                />
              </div>
              <p className="tnum mt-3 font-display text-[28px] font-bold leading-none tracking-[-0.03em]">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="scroll-slim -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors",
                status === filter.value
                  ? "border-ink bg-ink text-paper"
                  : "border-ink/15 bg-white text-ink/70 hover:border-ink/40",
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="relative lg:w-[300px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, phone or reference"
            className="h-11 w-full rounded-full border border-ink/20 bg-white pl-10 pr-4 text-[13.5px] focus:border-ink focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-ink/15 bg-white">
        {queue.isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-ink/30" />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Inbox className="h-8 w-8 text-ink/25" />
            <p className="mt-3 font-display text-base font-semibold">Nothing in this queue</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Try another status or clear the search.
            </p>
          </div>
        ) : (
          <>
            <table className="hidden w-full text-left text-[13px] md:table">
              <thead>
                <tr className="border-b border-ink/10 bg-paper/60 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="px-5 py-3 font-medium">Applicant</th>
                  <th className="px-4 py-3 font-medium">Reference</th>
                  <th className="px-4 py-3 font-medium">Requested</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Received</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ application, phone }) => (
                  <tr
                    key={application.id}
                    onClick={() => setSelected(application.reference)}
                    className="cursor-pointer border-b border-ink/[0.07] last:border-b-0 hover:bg-paper/60"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-medium">{application.fullName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{formatPhone(phone)}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11.5px]">{application.reference}</td>
                    <td className="px-4 py-3.5">
                      <p className="tnum font-medium">{kes(application.amount)}</p>
                      <p className="text-[11px] capitalize text-muted-foreground">
                        {application.product} · {application.termMonths} mo
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={application.status as LoanStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-muted-foreground">
                      {timeAgo(application.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <ArrowRight className="ml-auto h-4 w-4 text-ink/30" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-ink/10 md:hidden">
              {rows.map(({ application, phone }) => (
                <li key={application.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(application.reference)}
                    className="flex w-full flex-col gap-2 px-4 py-4 text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{application.fullName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {application.reference} · {formatPhone(phone)}
                        </p>
                      </div>
                      <StatusBadge status={application.status as LoanStatus} />
                    </div>
                    <p className="text-[12.5px] text-muted-foreground">
                      {kes(application.amount)} · {application.product} · {application.termMonths} mo ·{" "}
                      {timeAgo(application.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto border-l-ink/20 bg-paper p-0 sm:max-w-[600px]">
          <SheetTitle className="sr-only">Application case file</SheetTitle>
          {selected && <CaseFile reference={selected} onClose={() => setSelected(null)} />}
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

function CaseFile({ reference, onClose }: { reference: string; onClose: () => void }) {
  const utils = trpc.useUtils();
  const detail = trpc.ops.application.useQuery({ reference }, { retry: false });
  const [approveAmount, setApproveAmount] = useState<number | null>(null);
  const [approveTerm, setApproveTerm] = useState<number | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [declineNote, setDeclineNote] = useState("");

  useEffect(() => {
    if (detail.data) {
      setApproveAmount(detail.data.application.amount);
      setApproveTerm(detail.data.application.termMonths);
    }
  }, [detail.data]);

  const refresh = () => {
    utils.ops.application.invalidate({ reference });
    utils.ops.queue.invalidate();
    utils.ops.stats.invalidate();
  };

  const startReview = trpc.ops.startReview.useMutation({
    onSuccess: () => {
      toast.success("Application moved to review");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const decide = trpc.ops.decide.useMutation({
    onSuccess: (data) => {
      toast.success(data.quote ? `Approved for ${kes(data.quote.amount)}` : "Application declined");
      setApproveNote("");
      setDeclineNote("");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const disburse = trpc.ops.disburse.useMutation({
    onSuccess: () => {
      toast.success("Loan marked as disbursed — schedule created");
      refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const openDocument = async (documentId: number) => {
    try {
      const result = await utils.loans.documentUrl.fetch({ documentId });
      if (result.url) window.open(result.url, "_blank", "noopener");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the document.");
    }
  };

  if (detail.isLoading) {
    return (
      <div className="flex h-full items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-ink/30" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="p-8 text-center">
        <p className="font-display text-lg font-semibold">We couldn't open that application.</p>
        <p className="mx-auto mt-2 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
          It may have been removed or the queue is out of date. Refresh the queue and try again.
        </p>
        <Button onClick={onClose} variant="outline" className="mt-4 rounded-full">
          Close
        </Button>
      </div>
    );
  }

  const { application, applicant, documents, events, repayments, statusMeta } = detail.data;
  const product = PRODUCT_MAP[application.product];
  const busy = decide.isPending || disburse.isPending || startReview.isPending;

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-ink/10 bg-paper/95 px-6 py-5 backdrop-blur">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {application.reference}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight">{application.fullName}</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {product.name} · {kes(application.amount)} · {application.termMonths} months
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={application.status as LoanStatus} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close application"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/15 text-ink/60 transition-colors hover:border-ink/40 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">{statusMeta.description}</p>
      </div>

      <div className="space-y-5 px-6 py-6">
        <section className="rounded-xl border border-ink/15 bg-white p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Applicant</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
            <Detail label="Phone" value={formatPhone(applicant.phone)} mono />
            <Detail label="Member since" value={formatDate(applicant.memberSince)} />
            <Detail label="National ID" value={application.nationalId} mono />
            <Detail label="Date of birth" value={formatDate(application.dateOfBirth)} />
            <Detail label="County" value={application.county} />
            <Detail label="Employment" value={application.employmentStatus.replace("_", " ")} />
            <Detail label="Employer" value={application.employer ?? "—"} />
            <Detail label="Monthly income" value={kes(application.monthlyIncome)} />
            <Detail label="Obligations" value={kes(application.existingObligations)} />
            <Detail label="Purpose" value={application.purpose} />
          </dl>
        </section>

        <section className="rounded-xl border border-ink/15 bg-white p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Airtel Money wallet</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
            <Detail label="Credit score" value={String(applicant.creditScore)} />
            <Detail label="Credit limit" value={kes(applicant.creditLimit)} />
            <Detail label="Wallet balance" value={kes(applicant.walletBalance)} />
            <Detail label="Monthly inflow" value={kes(applicant.monthlyInflow)} />
            <Detail label="Tenure" value={`${applicant.tenureMonths} months`} />
            <Detail label="Requested LTV" value={`${Math.round((application.amount / Math.max(1, applicant.creditLimit)) * 100)}% of limit`} />
          </dl>
        </section>

        <section className="rounded-xl border border-ink/15 bg-white p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Quote on file</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
            <Detail label="Principal" value={kes(application.amount)} />
            <Detail label="Interest" value={kes(application.interest)} />
            <Detail label="Service fee" value={kes(application.serviceFee)} />
            <Detail label="Monthly" value={kes(application.monthlyPayment)} />
            <Detail label="Total repayable" value={kes(application.totalRepayable)} />
            <Detail label="Rate" value={`${(application.interestRateBps / 100).toFixed(1)}% / mo`} />
          </dl>
        </section>

        <section className="rounded-xl border border-ink/15 bg-white p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">KYC documents</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {documents.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => openDocument(doc.id)}
                className="flex flex-col items-start gap-1 rounded-lg border border-ink/10 p-3 text-left hover:border-ink/30"
              >
                <FileText className="h-4 w-4 text-ink/45" />
                <span className="text-[11.5px] font-medium capitalize">{doc.kind.replace(/_/g, " ")}</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Open</span>
              </button>
            ))}
            {documents.length === 0 && (
              <p className="text-[12px] text-muted-foreground">No documents attached.</p>
            )}
          </div>
        </section>

        {application.status === "submitted" && (
          <Button
            onClick={() => startReview.mutate({ applicationId: application.id })}
            disabled={busy}
            className="w-full rounded-full bg-ink py-5 text-[13.5px] font-semibold hover:bg-ink/85"
          >
            {startReview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Start credit review"}
          </Button>
        )}

        {(application.status === "submitted" || application.status === "under_review" || application.status === "approved") && (
          <section className="rounded-xl border border-ink/20 bg-white p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Decision</p>
            <Tabs defaultValue="approve" className="mt-3">
              <TabsList className="grid w-full grid-cols-2 rounded-full bg-paper p-1">
                <TabsTrigger value="approve" className="rounded-full text-[12.5px] data-[state=active]:bg-ink data-[state=active]:text-paper">
                  Approve
                </TabsTrigger>
                <TabsTrigger value="decline" className="rounded-full text-[12.5px] data-[state=active]:bg-brand data-[state=active]:text-white">
                  Decline
                </TabsTrigger>
              </TabsList>

              <TabsContent value="approve" className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                      Amount (KES)
                    </span>
                    <input
                      value={approveAmount ?? ""}
                      onChange={(event) => setApproveAmount(Number(event.target.value.replace(/\D/g, "")) || 0)}
                      inputMode="numeric"
                      className="tnum mt-1.5 h-10 w-full rounded-lg border border-ink/20 px-3 text-[13.5px] focus:border-ink focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                      Term
                    </span>
                    <select
                      value={approveTerm ?? product.terms[0]}
                      onChange={(event) => setApproveTerm(Number(event.target.value))}
                      className="mt-1.5 h-10 w-full rounded-lg border border-ink/20 px-3 text-[13.5px] focus:border-ink focus:outline-none"
                    >
                      {product.terms.map((term) => (
                        <option key={term} value={term}>
                          {term} {term === 1 ? "month" : "months"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <textarea
                  value={approveNote}
                  onChange={(event) => setApproveNote(event.target.value)}
                  placeholder="Decision note for the applicant (optional)"
                  rows={2}
                  className="w-full rounded-lg border border-ink/20 px-3 py-2 text-[13px] focus:border-ink focus:outline-none"
                />
                <Button
                  onClick={() =>
                    decide.mutate({
                      applicationId: application.id,
                      outcome: "approved",
                      note: approveNote,
                      amount: approveAmount ?? undefined,
                      termMonths: approveTerm ?? undefined,
                    })
                  }
                  disabled={busy}
                  className="w-full rounded-full bg-[#0F7A4F] py-5 text-[13px] font-semibold hover:bg-[#0c6441]"
                >
                  {decide.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><CheckCircle2 className="mr-1.5 h-4 w-4" /> Approve loan</>}
                </Button>
              </TabsContent>

              <TabsContent value="decline" className="mt-4 space-y-3">
                <textarea
                  value={declineNote}
                  onChange={(event) => setDeclineNote(event.target.value)}
                  placeholder="Reason shown to the applicant (required)"
                  rows={3}
                  className="w-full rounded-lg border border-ink/20 px-3 py-2 text-[13px] focus:border-ink focus:outline-none"
                />
                <Button
                  onClick={() =>
                    decide.mutate({
                      applicationId: application.id,
                      outcome: "declined",
                      note: declineNote,
                    })
                  }
                  disabled={busy}
                  variant="destructive"
                  className="w-full rounded-full py-5 text-[13px] font-semibold"
                >
                  {decide.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><XCircle className="mr-1.5 h-4 w-4" /> Decline application</>}
                </Button>
              </TabsContent>
            </Tabs>
          </section>
        )}

        {application.status === "approved" && (
          <Button
            onClick={() => disburse.mutate({ applicationId: application.id })}
            disabled={busy}
            className="w-full rounded-full bg-brand py-5 text-[13.5px] font-semibold hover:bg-brand-deep"
          >
            {disburse.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Banknote className="mr-1.5 h-4 w-4" /> Mark as disbursed</>}
          </Button>
        )}

        {application.decisionNote && (
          <section className="rounded-xl border border-ink/15 bg-sand/50 p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Decision note</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink/80">{application.decisionNote}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {application.reviewedBy} · {formatDateTime(application.reviewedAt)}
            </p>
          </section>
        )}

        {repayments.length > 0 && (
          <section className="rounded-xl border border-ink/15 bg-white p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Schedule</p>
            <ul className="mt-3 space-y-1.5 text-[12.5px]">
              {repayments.map((row) => (
                <li key={row.id} className="flex items-center justify-between rounded-md bg-paper/60 px-2.5 py-1.5">
                  <span className="text-muted-foreground">
                    {row.installmentNo}. {formatDate(row.dueDate, "d MMM yyyy")}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="tnum">{kes(row.amount)}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.08em]",
                        row.status === "paid" ? "bg-[#0F7A4F]/10 text-[#0F7A4F]" : "bg-ink/[0.06] text-ink/60",
                      )}
                    >
                      {row.status}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-xl border border-ink/15 bg-white p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Timeline</p>
          <div className="mt-4">
            <ApplicationTimeline events={events} />
          </div>
        </section>
      </div>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">{label}</dt>
      <dd className={cn("mt-0.5 capitalize text-ink", mono && "font-mono normal-case")}>{value}</dd>
    </div>
  );
}
