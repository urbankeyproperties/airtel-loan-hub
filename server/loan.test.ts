import { describe, expect, it } from "vitest";
import {
  PRODUCTS,
  PRODUCT_MAP,
  addMonths,
  installmentDueDate,
  quoteLoan,
  validateLoanRequest,
} from "../shared/loan";

describe("quoteLoan", () => {
  it("prices a Flex loan with flat interest and a service fee", () => {
    const quote = quoteLoan("flex", 25_000, 4);
    expect(quote.amount).toBe(25_000);
    expect(quote.interest).toBe(Math.round(25_000 * 0.045 * 4));
    expect(quote.serviceFee).toBe(Math.round(25_000 * 0.015));
    expect(quote.totalRepayable).toBe(quote.amount + quote.interest + quote.serviceFee);
    expect(quote.monthlyPayment).toBe(quote.installments[0].amount);
  });

  it("splits the total across installments without losing a shilling", () => {
    for (const product of PRODUCTS) {
      for (const term of product.terms) {
        const quote = quoteLoan(product.id, product.minAmount + product.step, term);
        const total = quote.installments.reduce((sum, row) => sum + row.amount, 0);
        const principal = quote.installments.reduce((sum, row) => sum + row.principal, 0);
        expect(total).toBe(quote.totalRepayable);
        expect(principal).toBe(quote.amount);
        expect(quote.installments).toHaveLength(term);
      }
    }
  });

  it("rounds to whole shillings", () => {
    const quote = quoteLoan("express", 500, 1);
    expect(Number.isInteger(quote.totalRepayable)).toBe(true);
    expect(quote.totalRepayable).toBe(535);
  });
});

describe("validateLoanRequest", () => {
  it("rejects amounts outside the product range", () => {
    expect(validateLoanRequest({ productId: "express", amount: 100, termMonths: 1 })).toMatch(/starts at/i);
    expect(validateLoanRequest({ productId: "express", amount: 50_000, termMonths: 1 })).toMatch(/tops out/i);
  });

  it("rejects amounts that are not on the product step", () => {
    expect(validateLoanRequest({ productId: "flex", amount: 25_500, termMonths: 3 })).toMatch(/steps of/i);
  });

  it("rejects unsupported terms", () => {
    expect(validateLoanRequest({ productId: "flex", amount: 25_000, termMonths: 9 })).toMatch(/term/i);
  });

  it("rejects amounts above the customer's limit", () => {
    expect(validateLoanRequest({ productId: "flex", amount: 30_000, termMonths: 3 }, 20_000)).toMatch(/limit/i);
    expect(validateLoanRequest({ productId: "flex", amount: 20_000, termMonths: 3 }, 20_000)).toBeNull();
  });

  it("accepts a valid request", () => {
    expect(validateLoanRequest({ productId: "plus", amount: 100_000, termMonths: 12 })).toBeNull();
  });
});

describe("schedule dates", () => {
  it("clamps end-of-month dates", () => {
    const result = addMonths(new Date("2026-01-31T12:00:00Z"), 1);
    expect(result.toISOString().slice(0, 10)).toBe("2026-02-28");
  });

  it("produces ISO dates one month apart", () => {
    expect(installmentDueDate("2026-03-15", 1)).toBe("2026-04-15");
    expect(installmentDueDate("2026-03-15", 3)).toBe("2026-06-15");
  });

  it("keeps every product priced consistently", () => {
    expect(PRODUCT_MAP.flex.rateBps).toBe(450);
    expect(PRODUCT_MAP.plus.terms).toContain(24);
  });
});
