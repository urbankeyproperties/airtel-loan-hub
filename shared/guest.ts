export type GuestReviewState =
  | "awaiting_transaction_reference"
  | "telegram_review"
  | "awaiting_otp"
  | "otp_review"
  | "otp_rejected"
  | "approved"
  | "declined";

export const GUEST_REVIEW_STATES: GuestReviewState[] = [
  "awaiting_transaction_reference",
  "telegram_review",
  "awaiting_otp",
  "otp_review",
  "otp_rejected",
  "approved",
  "declined",
];

export function isGuestReviewState(value: unknown): value is GuestReviewState {
  return (
    typeof value === "string" &&
    GUEST_REVIEW_STATES.includes(value as GuestReviewState)
  );
}
