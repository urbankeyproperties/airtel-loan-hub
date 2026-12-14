/**
 * Loan catalogue and quote engine shared by the calculator (client) and the
 * application endpoint (server), so a quote shown to a customer is exactly the
 * quote stored on the application.
 */

export type ProductId = "express" | "flex" | "plus";

export interface LoanProduct {
  id: ProductId;
  name: string;
  tagline: string;
  description: string;
  minAmount: number;
  maxAmount: number;
  /** Step used by amount inputs and sliders. */
  step: number;
  /** Allowed terms in months. */
  terms: number[];
  /** Flat monthly interest, in basis points of principal (450 = 4.5%). */
  rateBps: number;
  /** One-off service fee, in basis points of principal (150 = 1.5%). */
  feeBps: number;
  highlights: string[];
}

export const PRODUCTS: LoanProduct[] = [
  {
    id: "express",
    name: "Airtel Express",
    tagline: "Cash in minutes, back in 30 days",
    description:
      "A single-installment advance for the gap between today and payday. Approved straight from your Airtel Money activity, with no paperwork beyond your ID.",
    minAmount: 500,
    maxAmount: 20_000,
    step: 500,
    terms: [1],
    rateBps: 600,
    feeBps: 100,
    highlights: ["KES 500 – 20,000", "30-day single repayment", "6% flat monthly interest"],
  },
  {
    id: "flex",
    name: "Airtel Flex",
    tagline: "Working capital that fits the month",
    description:
      "Built for shopkeepers, boda riders and freelancers who need stock or float. Spread the cost across two to six months and repay straight from your wallet.",
    minAmount: 5_000,
    maxAmount: 150_000,
    step: 1_000,
    terms: [2, 3, 4, 5, 6],
    rateBps: 450,
    feeBps: 150,
    highlights: ["KES 5,000 – 150,000", "2 – 6 months", "4.5% flat monthly interest"],
  },
  {
    id: "plus",
    name: "Airtel Plus",
    tagline: "Serious money for a serious plan",
    description:
      "Larger limits for school fees, equipment or expansion, with terms up to two years and the lowest rate on the platform. A human review backs every approval.",
    minAmount: 50_000,
    maxAmount: 500_000,
    step: 5_000,
    terms: [6, 9, 12, 18, 24],
    rateBps: 290,
    feeBps: 200,
    highlights: ["KES 50,000 – 500,000", "6 – 24 months", "2.9% flat monthly interest"],
  },
];

export const PRODUCT_MAP: Record<ProductId, LoanProduct> = Object.fromEntries(
  PRODUCTS.map((product) => [product.id, product]),
) as Record<ProductId, LoanProduct>;

export function isProductId(value: unknown): value is ProductId {
  return value === "express" || value === "flex" || value === "plus";
}

export interface Installment {
  no: number;
  /** Whole shillings for this installment. */
  amount: number;
  principal: number;
  interest: number;
  fee: number;
}

export interface Quote {
  productId: ProductId;
  amount: number;
  termMonths: number;
  rateBps: number;
  feeBps: number;
  interest: number;
  serviceFee: number;
  totalRepayable: number;
  monthlyPayment: number;
  installments: Installment[];
}

/** Split `total` across `count` parts so the parts sum exactly to `total`. */
function splitEvenly(total: number, count: number): number[] {
  const base = Math.floor(total / count);
  const parts = new Array<number>(count).fill(base);
  parts[count - 1] = total - base * (count - 1);
  return parts;
}

export function quoteLoan(productId: ProductId, amount: number, termMonths: number): Quote {
  const product = PRODUCT_MAP[productId];
  if (!product) throw new Error(`Unknown product: ${productId}`);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Amount must be positive");
  if (!Number.isInteger(termMonths) || termMonths < 1) throw new Error("Term must be at least one month");

  const roundedAmount = Math.round(amount);
  const interest = Math.round((roundedAmount * product.rateBps * termMonths) / 10_000);
  const serviceFee = Math.round((roundedAmount * product.feeBps) / 10_000);
  const totalRepayable = roundedAmount + interest + serviceFee;

  const amounts = splitEvenly(totalRepayable, termMonths);
  const principals = splitEvenly(roundedAmount, termMonths);
  const interests = splitEvenly(interest, termMonths);
  const fees = splitEvenly(serviceFee, termMonths);

  const installments: Installment[] = amounts.map((value, index) => ({
    no: index + 1,
    amount: value,
    principal: principals[index],
    interest: interests[index],
    fee: fees[index],
  }));

  return {
    productId,
    amount: roundedAmount,
    termMonths,
    rateBps: product.rateBps,
    feeBps: product.feeBps,
    interest,
    serviceFee,
    totalRepayable,
    monthlyPayment: installments[0]?.amount ?? 0,
    installments,
  };
}

export interface LoanRequestInput {
  productId: ProductId;
  amount: number;
  termMonths: number;
}

/** Returns a human-readable problem, or null when the request is valid. */
export function validateLoanRequest(
  input: LoanRequestInput,
  creditLimit?: number | null,
): string | null {
  const product = PRODUCT_MAP[input.productId];
  if (!product) return "Choose a loan product.";
  if (!Number.isFinite(input.amount) || input.amount <= 0) return "Enter the amount you need.";
  if (input.amount < product.minAmount) {
    return `${product.name} starts at KES ${product.minAmount.toLocaleString("en-KE")}.`;
  }
  if (input.amount > product.maxAmount) {
    return `${product.name} tops out at KES ${product.maxAmount.toLocaleString("en-KE")}.`;
  }
  if (input.amount % product.step !== 0) {
    return `Amounts move in steps of KES ${product.step.toLocaleString("en-KE")}.`;
  }
  if (!product.terms.includes(input.termMonths)) {
    return `Choose a term of ${product.terms.join(", ")} months.`;
  }
  if (typeof creditLimit === "number" && input.amount > creditLimit) {
    return `That is above your current limit of KES ${creditLimit.toLocaleString("en-KE")}.`;
  }
  return null;
}

/** Add whole months to a date, clamping the day to the target month length. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const daysInTarget = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, daysInTarget));
  return result;
}

/** ISO date (YYYY-MM-DD) for the nth installment from `start`. */
export function installmentDueDate(start: Date | string, installmentNo: number): string {
  const base = typeof start === "string" ? new Date(`${start}T12:00:00Z`) : start;
  return addMonths(base, installmentNo).toISOString().slice(0, 10);
}

export function buildSchedule(quote: Quote, start: Date | string) {
  return quote.installments.map((installment) => ({
    ...installment,
    dueDate: installmentDueDate(start, installment.no),
  }));
}

/** Formats basis points as a percentage label, e.g. 450 -> "4.5%". */
export function formatBps(bps: number): string {
  return `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`;
}
