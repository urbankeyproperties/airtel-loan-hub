import { describe, expect, it } from "vitest";
import { canTransition, isOpenApplication, STATUS_META } from "../shared/status";
import { generateReference } from "./db";
import { hashPin, verifyPin } from "./auth";

describe("status machine", () => {
  it("allows the happy path", () => {
    expect(canTransition("submitted", "under_review")).toBe(true);
    expect(canTransition("under_review", "approved")).toBe(true);
    expect(canTransition("approved", "disbursed")).toBe(true);
    expect(canTransition("disbursed", "closed")).toBe(true);
  });

  it("allows declines before money moves", () => {
    expect(canTransition("submitted", "declined")).toBe(true);
    expect(canTransition("under_review", "declined")).toBe(true);
    expect(canTransition("approved", "declined")).toBe(true);
  });

  it("rejects skipping review, skipping disbursement or reviving a closed loan", () => {
    expect(canTransition("submitted", "approved")).toBe(false);
    expect(canTransition("approved", "closed")).toBe(false);
    expect(canTransition("declined", "approved")).toBe(false);
    expect(canTransition("closed", "disbursed")).toBe(false);
    expect(canTransition("disbursed", "declined")).toBe(false);
  });

  it("has metadata for every status", () => {
    expect(STATUS_META.disbursed.label).toBe("Disbursed");
    expect(isOpenApplication("under_review")).toBe(true);
    expect(isOpenApplication("declined")).toBe(false);
  });
});

describe("application references", () => {
  it("uses the AL- prefix and unambiguous characters", () => {
    const reference = generateReference();
    expect(reference).toMatch(/^AL-[A-HJ-NP-Z2-9]{8}$/);
  });

  it("does not collide across a thousand references", () => {
    const seen = new Set<string>();
    for (let index = 0; index < 1000; index += 1) seen.add(generateReference());
    expect(seen.size).toBe(1000);
  });
});

describe("PIN hashing", () => {
  it("verifies the correct PIN and rejects the wrong one", () => {
    const stored = hashPin("1234");
    expect(stored.startsWith("scrypt:")).toBe(true);
    expect(verifyPin("1234", stored)).toBe(true);
    expect(verifyPin("4321", stored)).toBe(false);
  });

  it("salts every hash", () => {
    expect(hashPin("1234")).not.toBe(hashPin("1234"));
  });

  it("rejects malformed stored hashes", () => {
    expect(verifyPin("1234", "plaintext")).toBe(false);
  });
});
