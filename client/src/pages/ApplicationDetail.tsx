import { Link, useParams } from "wouter";
import { ArrowLeft, FileText, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ApplicationTimeline, StageTracker } from "@/components/ApplicationTimeline";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useRequireUser } from "@/hooks/useRequireUser";
import { kes, formatDate, formatDateTime } from "@/lib/format";
import type { LoanStatus } from "@shared/status";

const NAV = [
  { href: "/dashboard", label: "Overview", icon: FileText },
];

export default function ApplicationDetail() {
  const params = useParams<{ reference: string }>();
  const reference = params.reference ?? "";
  const { user, loading } = useRequireUser("customer");
  const utils = trpc.useUtils();

  const detail = trpc.loans.application.useQuery(
    { reference },
    { enabled: Boolean(user && reference), retry: false },
  );

  const openDocument = async (documentId: number) => {
    try {
      const result = await utils.loans.documentUrl.fetch({ documentId });
      if (result.url) window.open(result.url, "_blank", "noopener");
      else toast.error("That document is not available.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the document.");
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <Loader2 className="h-6 w-6 animate-spin text-ink/40" />
      </div>
    );
  }

  const application = detail.data?.application;
  const repayments = detail.data?.repayments ?? [];

  return (
    <AppShell nav={NAV}>
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink/60 hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
      </Link>

      {detail.isLoading && (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-ink/30" />
        </div>
      )}

      {detail.isError && (
        <div className="mt-8 rounded-2xl border border-ink/12 bg-white px-6 py-12 text-center">
          <p className="font-display text-[22px] font-semibold tracking-[-0.03em]">
            We couldn't open that application.
          </p>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
            Check the reference number, or head back to your dashboard to see everything on your
            account.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-[13px] font-semibold text-paper hover:bg-ink/85"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to dashboard
          </Link>
        </div>
      )}

      {application && detail.data && (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
                {application.reference}
              </p>
              <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-[-0.04em] sm:text-[38px]">
                {kes(application.amount)} · {application.termMonths} months
              </h1>
              <p className="mt-1 text-[13px] capitalize text-muted-foreground">
                {application.product} loan · applied {formatDateTime(application.createdAt)}
              </p>
            </div>
            <StatusBadge status={application.status as LoanStatus} />
          </div>

          <div className="mt-6 rounded-2xl border border-ink/15 bg-white p-5">
            <StageTracker status={application.status as LoanStatus} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
            <div className="space-y-6">
              <section className="rounded-2xl border border-ink/15 bg-white p-6">
                <h2 className="font-display text-lg font-semibold">Activity</h2>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  Every decision, note and repayment on this loan.
                </p>
                <div className="mt-6">
                  <ApplicationTimeline events={detail.data.events} />
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-ink/15 bg-white">
                <div className="flex items-center justify-between border-b border-ink/10 px-6 py-4">
                  <h2 className="font-display text-lg font-semibold">Repayment schedule</h2>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {repayments.filter((row) => row.status === "paid").length}/{repayments.length} paid
                  </span>
                </div>
                {repayments.length === 0 ? (
                  <p className="px-6 py-8 text-[13px] text-muted-foreground">
                    The schedule is generated when the loan is disbursed.
                  </p>
                ) : (
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="bg-paper/60 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                        <th className="px-6 py-2.5 font-medium">#</th>
                        <th className="px-3 py-2.5 font-medium">Due date</th>
                        <th className="px-3 py-2.5 font-medium">Amount</th>
                        <th className="px-6 py-2.5 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {repayments.map((row) => (
                        <tr key={row.id} className="border-t border-ink/[0.07]">
                          <td className="px-6 py-3 text-muted-foreground">{row.installmentNo}</td>
                          <td className="px-3 py-3">{formatDate(row.dueDate, "d MMM yyyy")}</td>
                          <td className="tnum px-3 py-3 font-medium">{kes(row.amount)}</td>
                          <td className="px-6 py-3">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] ${
                                row.status === "paid"
                                  ? "bg-[#0F7A4F]/10 text-[#0F7A4F]"
                                  : "bg-ink/[0.06] text-ink/70"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>

            <aside className="space-y-4">
              <div className="rounded-2xl bg-ink p-6 text-paper">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-paper/45">Loan terms</p>
                <dl className="mt-4 space-y-2.5 text-[12.5px]">
                  <Row label="Principal" value={kes(application.amount)} />
                  <Row label="Interest" value={kes(application.interest)} />
                  <Row label="Service fee" value={kes(application.serviceFee)} />
                  <div className="flex justify-between border-t border-white/15 pt-2.5 font-semibold">
                    <dt>Total repayable</dt>
                    <dd className="tnum">{kes(application.totalRepayable)}</dd>
                  </div>
                  <Row label="Monthly installment" value={kes(application.monthlyPayment)} />
                  <Row label="Rate" value={`${(application.interestRateBps / 100).toFixed(1)}% / month`} plain />
                </dl>
              </div>

              <div className="rounded-2xl border border-ink/15 bg-white p-5">
                <h3 className="font-display text-base font-semibold">Applicant details</h3>
                <dl className="mt-3 space-y-2 text-[12.5px]">
                  <Row label="Name" value={application.fullName} dark />
                  <Row label="National ID" value={application.nationalId} dark />
                  <Row label="Date of birth" value={formatDate(application.dateOfBirth)} dark />
                  <Row label="County" value={application.county} dark />
                  <Row label="Employment" value={application.employmentStatus.replace("_", " ")} dark />
                  <Row label="Monthly income" value={kes(application.monthlyIncome)} dark />
                  <Row label="Obligations" value={kes(application.existingObligations)} dark />
                  <Row label="Purpose" value={application.purpose} dark plain />
                </dl>
              </div>

              <div className="rounded-2xl border border-ink/15 bg-white p-5">
                <h3 className="font-display text-base font-semibold">Documents</h3>
                <ul className="mt-3 space-y-2">
                  {detail.data.documents.map((doc) => (
                    <li key={doc.id}>
                      <button
                        type="button"
                        onClick={() => openDocument(doc.id)}
                        className="flex w-full items-center gap-2.5 rounded-lg border border-ink/10 px-3 py-2.5 text-left text-[12.5px] hover:border-ink/30"
                      >
                        <FileText className="h-4 w-4 text-ink/50" />
                        <span className="flex-1 truncate">{doc.fileName}</span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                          Open
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F7A4F]" />
                  Links expire after ten minutes and only work for you and the analyst on your file.
                </p>
              </div>

              {application.decisionNote && (
                <div className="rounded-2xl border border-ink/15 bg-sand/50 p-5">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    Analyst note
                  </p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-ink/80">{application.decisionNote}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {application.reviewedBy} · {formatDate(application.reviewedAt)}
                  </p>
                </div>
              )}

              {application.status === "closed" && (
                <Button asChild className="w-full rounded-full bg-brand py-5 text-[13px] font-semibold hover:bg-brand-deep">
                  <Link href="/apply">Borrow again</Link>
                </Button>
              )}
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}

function Row({
  label,
  value,
  dark = false,
  plain = false,
}: {
  label: string;
  value: string;
  dark?: boolean;
  plain?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={dark ? "text-muted-foreground" : "text-paper/55"}>{label}</dt>
      <dd className={`text-right ${plain ? "" : "capitalize"} ${dark ? "text-ink" : "tnum text-paper/90"}`}>
        {value}
      </dd>
    </div>
  );
}
