import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquare,
  Search,
  XCircle,
} from "lucide-react";
import { TRACK_STAGES, type LoanStatus } from "@shared/status";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";

type TimelineEvent = {
  id: number;
  type: string;
  message: string;
  actorRole: string;
  actorName: string;
  createdAt: Date | string;
};

function iconFor(type: string) {
  switch (type) {
    case "submitted":
      return FileText;
    case "under_review":
      return Search;
    case "approved":
      return BadgeCheck;
    case "declined":
      return XCircle;
    case "disbursed":
      return Banknote;
    case "closed":
      return CheckCircle2;
    case "repayment":
      return CheckCircle2;
    default:
      return MessageSquare;
  }
}

const DOT_TONE: Record<string, string> = {
  approved: "bg-[#0F7A4F] text-white",
  disbursed: "bg-[#0F7A4F] text-white",
  closed: "bg-ink text-white",
  declined: "bg-brand text-white",
  under_review: "bg-ink text-white",
  submitted: "bg-white text-ink border border-ink",
  repayment: "bg-white text-[#0F7A4F] border border-[#0F7A4F]",
};

export function ApplicationTimeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-muted-foreground">No activity recorded yet.</p>;
  }

  return (
    <ol className="relative space-y-5 border-l border-ink/15 pl-6">
      {events.map((event) => {
        const Icon = iconFor(event.type);
        return (
          <li key={event.id} className="relative">
            <span
              className={cn(
                "absolute -left-[35px] flex h-7 w-7 items-center justify-center rounded-full",
                DOT_TONE[event.type] ?? "bg-white text-ink border border-ink/30",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
            </span>
            <p className="text-sm leading-relaxed text-ink">{event.message}</p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {event.actorName} · {event.actorRole === "staff" ? "Airtel Loan Hub" : "Applicant"} ·{" "}
              {timeAgo(event.createdAt)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function StageTracker({ status }: { status: LoanStatus }) {
  const declined = status === "declined";
  const activeIndex = declined ? 1 : TRACK_STAGES.indexOf(status);
  const stages = declined ? ["submitted", "under_review"] : TRACK_STAGES;

  return (
    <div className="flex items-stretch gap-1.5">
      {stages.map((stage, index) => {
        const complete = index < activeIndex || status === "closed";
        const current = index === activeIndex && status !== "closed";
        const isDeclined = declined && index === stages.length - 1;
        return (
          <div key={stage} className="flex-1">
            <div
              className={cn(
                "h-1.5 rounded-full",
                isDeclined
                  ? "bg-brand"
                  : complete
                    ? "bg-ink"
                    : current
                      ? "bg-brand"
                      : "bg-ink/12",
              )}
            />
            <p
              className={cn(
                "mt-2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.07em]",
                complete || current ? "text-ink" : "text-muted-foreground/70",
              )}
            >
              {stage === "submitted"
                ? "Received"
                : stage === "under_review"
                  ? "Review"
                  : stage === "approved"
                    ? "Approved"
                    : stage === "disbursed"
                      ? "Paid"
                      : "Repaid"}
            </p>
          </div>
        );
      })}
      {declined && (
        <div className="flex-1">
          <div className="h-1.5 rounded-full bg-brand" />
          <p className="mt-2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.1em] text-brand">
            Declined
          </p>
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-ink/25 bg-white/60 p-6">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink/5">
        <Clock3 className="h-5 w-5 text-ink/60" />
      </span>
      <div>
        <p className="font-display text-base font-semibold">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}
