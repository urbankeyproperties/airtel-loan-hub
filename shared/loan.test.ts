import { describe, expect, it } from "vitest";
import {
  buildLoanReference,
  formatAmount,
  loanApplicationSchema,
  LOAN_MAX_AMOUNT,
  LOAN_MIN_AMOUNT,
  REPAYMENT_OPTIONS,
} from "./loan";

const validApplication = {
  fullName: "Amina Njeri",
  phone: "+254 712 345 678",
  amount: "50000",
  repaymentMonths: "12",
};

describe("loanApplicationSchema", () => {
  it("accepts a complete application and coerces numeric fields", () => {
    const parsed = loanApplicationSchema.parse(validApplication);
    expect(parsed).toEqual({
      fullName: "Amina Njeri",
      phone: "+254 712 345 678",
      amount: 50000,
      repaymentMonths: 12,
    });
  });

  it("trims surrounding whitespace from the name", () => {
    const parsed = loanApplicationSchema.parse({
      ...validApplication,
      fullName: "  Chidi Okafor  ",
    });
    expect(parsed.fullName).toBe("Chidi Okafor");
  });

  it("rejects names with digits", () => {
    const result = loanApplicationSchema.safeParse({ ...validApplication, fullName: "Amina 2" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toEqual(["fullName"]);
    }
  });

  it("rejects phone numbers that are too short or contain letters", () => {
    expect(loanApplicationSchema.safeParse({ ...validApplication, phone: "071234" }).success).toBe(false);
    expect(loanApplicationSchema.safeParse({ ...validApplication, phone: "0712 ABC 678" }).success).toBe(false);
  });

  it("enforces the amount range and whole numbers", () => {
    expect(
      loanApplicationSchema.safeParse({ ...validApplication, amount: String(LOAN_MIN_AMOUNT - 1) }).success,
    ).toBe(false);
    expect(
      loanApplicationSchema.safeParse({ ...validApplication, amount: String(LOAN_MAX_AMOUNT + 1) }).success,
    ).toBe(false);
    expect(loanApplicationSchema.safeParse({ ...validApplication, amount: "1000.5" }).success).toBe(false);
    expect(loanApplicationSchema.safeParse({ ...validApplication, amount: "" }).success).toBe(false);
  });

  it("only accepts the offered repayment periods", () => {
    for (const months of REPAYMENT_OPTIONS) {
      expect(
        loanApplicationSchema.safeParse({ ...validApplication, repaymentMonths: String(months) }).success,
      ).toBe(true);
    }
    expect(loanApplicationSchema.safeParse({ ...validApplication, repaymentMonths: "7" }).success).toBe(false);
  });
});

describe("formatAmount", () => {
  it("adds thousands separators to digit strings", () => {
    expect(formatAmount("25000")).toBe("25,000");
    expect(formatAmount(1000000)).toBe("1,000,000");
    expect(formatAmount("")).toBe("");
  });
});

describe("buildLoanReference", () => {
  it("returns a four-digit reference", () => {
    const reference = buildLoanReference(new Date(2026, 11, 14), () => 0.1);
    expect(reference).toMatch(/^\d{4}$/);
    expect(reference).toBe("1900");
  });
});
