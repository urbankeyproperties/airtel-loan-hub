import { describe, expect, it } from "vitest";
import { normalisePhone, offerForProfile, profileForPhone } from "../shared/eligibility";
import { PRODUCT_MAP } from "../shared/loan";

describe("normalisePhone", () => {
  it("accepts local and international Kenyan formats", () => {
    expect(normalisePhone("0712 345 678")).toBe("0712345678");
    expect(normalisePhone("+254712345678")).toBe("0712345678");
    expect(normalisePhone("254712345678")).toBe("0712345678");
    expect(normalisePhone("0112-345-678")).toBe("0112345678");
  });

  it("rejects non-mobile or malformed numbers", () => {
    expect(normalisePhone("0212345678")).toBeNull();
    expect(normalisePhone("0712345")).toBeNull();
    expect(normalisePhone("not a phone")).toBeNull();
  });
});

describe("profileForPhone", () => {
  it("is deterministic per number", () => {
    const a = profileForPhone("0712345678");
    const b = profileForPhone("0712345678");
    expect(a).toEqual(b);
  });

  it("stays inside plausible ranges and always offers a usable limit", () => {
    for (const phone of ["0712345678", "0722334455", "0733445566", "0766778899", "0700000000"]) {
      const profile = profileForPhone(phone);
      expect(profile.creditScore).toBeGreaterThanOrEqual(520);
      expect(profile.creditScore).toBeLessThanOrEqual(850);
      expect(profile.creditLimit).toBeGreaterThanOrEqual(5_000);
      expect(profile.creditLimit).toBeLessThanOrEqual(500_000);
      expect(profile.monthlyInflow).toBeGreaterThan(0);
    }
  });

  it("caps a product offer at the smaller of limit and product maximum", () => {
    const profile = profileForPhone("0712345678");
    const offer = offerForProfile(profile, PRODUCT_MAP.plus);
    if (offer !== null) {
      expect(offer).toBeLessThanOrEqual(Math.min(profile.creditLimit, PRODUCT_MAP.plus.maxAmount));
      expect(offer).toBeGreaterThanOrEqual(PRODUCT_MAP.plus.minAmount);
    }
  });
});
