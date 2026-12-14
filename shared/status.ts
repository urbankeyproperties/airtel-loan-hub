export type LoanStatus =
  | "submitted"
  | "under_review"
  | "approved"
  | "declined"
  | "disbursed"
  | "closed";

export interface StatusMeta {
  label: string;
  short: string;
  description: string;
  tone: "neutral" | "info" | "warning" | "success" | "danger";
}

export const STATUS_META: Record<LoanStatus, StatusMeta> = {
  submitted: {
    label: "Submitted",
    short: "Received",
    description: "We have your application. An analyst picks it up next.",
    tone: "neutral",
  },
  under_review: {
    label: "Under review",
    short: "Review",
    description: "An analyst is checking your details and Airtel Money activity.",
    tone: "info",
  },
  approved: {
    label: "Approved",
    short: "Approved",
    description: "Your loan is approved and waiting for disbursement to your wallet.",
    tone: "success",
  },
  declined: {
    label: "Declined",
    short: "Declined",
    description: "We could not approve this application. You can apply again later.",
    tone: "danger",
  },
  disbursed: {
    label: "Disbursed",
    short: "Paid out",
    description: "Money is in your Airtel Money wallet. Repayments are scheduled.",
    tone: "success",
  },
  closed: {
    label: "Fully repaid",
    short: "Closed",
    description: "Every installment is settled. This loan is closed.",
    tone: "neutral",
  },
};

/** Happy-path stages used by the customer-facing progress tracker. */
export const TRACK_STAGES: LoanStatus[] = ["submitted", "under_review", "approved", "disbursed", "closed"];

const ALLOWED: Record<LoanStatus, LoanStatus[]> = {
  submitted: ["under_review", "declined"],
  under_review: ["approved", "declined"],
  approved: ["disbursed", "declined"],
  declined: [],
  disbursed: ["closed"],
  closed: [],
};

export function canTransition(from: LoanStatus, to: LoanStatus): boolean {
  return (ALLOWED[from] ?? []).includes(to);
}

export function statusLabel(status: LoanStatus): string {
  return STATUS_META[status]?.label ?? status;
}

export function isOpenApplication(status: LoanStatus): boolean {
  return status !== "declined" && status !== "closed";
}
