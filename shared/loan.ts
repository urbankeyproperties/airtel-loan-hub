import { z } from "zod";

export const LOAN_MIN_AMOUNT = 500;
export const LOAN_MAX_AMOUNT = 10_000_000;

export const REPAYMENT_OPTIONS = [3, 6, 9, 12, 18, 24] as const;
export type RepaymentMonths = (typeof REPAYMENT_OPTIONS)[number];

const amountLabel = (value: number) => value.toLocaleString("en-US");

export const loanApplicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(120, "Keep your name under 120 characters.")
    .regex(
      /^[\p{L}\p{M}][\p{L}\p{M}'’. -]*$/u,
      "Use letters, spaces, hyphens or apostrophes only.",
    ),
  phone: z
    .string()
    .trim()
    .min(1, "Enter your phone number.")
    .refine(
      (value) => /^\+?[\d\s()-]+$/.test(value),
      "Use digits, spaces, +, hyphens or parentheses only.",
    )
    .refine((value) => {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 9 && digits.length <= 15;
    }, "Enter a phone number with 9 to 15 digits."),
  amount: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce
      .number({ error: "Enter your loan amount." })
      .int("Enter a whole number.")
      .min(LOAN_MIN_AMOUNT, `Enter at least ${amountLabel(LOAN_MIN_AMOUNT)}.`)
      .max(LOAN_MAX_AMOUNT, `Enter no more than ${amountLabel(LOAN_MAX_AMOUNT)}.`),
  ),
  repaymentMonths: z.coerce
    .number({ error: "Choose a repayment period." })
    .int("Choose a repayment period.")
    .refine(
      (value) => (REPAYMENT_OPTIONS as readonly number[]).includes(value),
      "Choose one of the available repayment periods.",
    ),
});

export type LoanApplication = z.infer<typeof loanApplicationSchema>;

/** Formats a digit string or number with thousands separators, e.g. "25000" -> "25,000". */
export function formatAmount(value: string | number): string {
  const digits = String(value).replace(/\D/g, "");
  if (!digits) return "";
  return Number(digits).toLocaleString("en-US");
}

/** Builds a human-friendly application reference such as AL-261214-7KQ2. */
export function buildLoanReference(date = new Date(), random = Math.random): string {
  const stamp = [
    String(date.getFullYear()).slice(-2),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let index = 0; index < 4; index += 1) {
    suffix += alphabet[Math.floor(random() * alphabet.length)];
  }
  return `AL-${stamp}-${suffix}`;
}
