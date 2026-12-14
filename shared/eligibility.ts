/**
 * Deterministic "Airtel Money activity" model. In a production build this comes
 * from the wallet ledger and a credit bureau; here every phone number maps to a
 * stable, plausible profile so a customer always sees the same limit.
 */

export type CreditBand = "Starter" | "Builder" | "Trusted" | "Prime";

export interface WalletProfile {
  creditScore: number;
  walletBalance: number;
  monthlyInflow: number;
  tenureMonths: number;
  creditLimit: number;
  band: CreditBand;
}

/** FNV-1a, 32-bit. Stable across runs and platforms. */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Normalise Kenyan mobile numbers to 07XXXXXXXX / 01XXXXXXXX.
 * Accepts 07..., 01..., 2547..., +2547..., and numbers with spaces or dashes.
 * Returns null when the number is not a plausible Kenyan mobile number.
 */
export function normalisePhone(input: string): string | null {
  if (typeof input !== "string") return null;
  let digits = input.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.startsWith("254")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[17]\d{8}$/.test(digits)) return null;
  return `0${digits}`;
}

export function formatPhone(phone: string): string {
  const normalised = normalisePhone(phone);
  if (!normalised) return phone;
  return `${normalised.slice(0, 4)} ${normalised.slice(4, 7)} ${normalised.slice(7)}`;
}

function bandFor(score: number): CreditBand {
  if (score >= 760) return "Prime";
  if (score >= 690) return "Trusted";
  if (score >= 600) return "Builder";
  return "Starter";
}

export function profileForPhone(phone: string): WalletProfile {
  const normalised = normalisePhone(phone) ?? phone;
  const hash = hashString(`airtel-money:${normalised}`);
  const creditScore = 520 + (hash % 331); // 520 – 850
  const band = bandFor(creditScore);
  const walletBalance = 250 + ((hash >>> 7) % 38_000);
  const monthlyInflow = 9_000 + ((hash >>> 11) % 96_000);
  const tenureMonths = 3 + ((hash >>> 17) % 84);

  const ceiling =
    creditScore >= 800 ? 500_000 : creditScore >= 740 ? 300_000 : creditScore >= 680 ? 150_000 : creditScore >= 600 ? 60_000 : 15_000;

  const activityCap = Math.floor((monthlyInflow * 1.6) / 5_000) * 5_000;
  const creditLimit = Math.max(5_000, Math.min(ceiling, activityCap));

  return { creditScore, walletBalance, monthlyInflow, tenureMonths, creditLimit, band };
}

/** Amount a product can actually offer this customer today. */
export function offerForProfile(profile: WalletProfile, product: { minAmount: number; maxAmount: number }) {
  const capped = Math.min(profile.creditLimit, product.maxAmount);
  if (capped < product.minAmount) return null;
  return capped;
}
