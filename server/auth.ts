import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { parse as parseCookie } from "cookie";
import type { Request } from "express";
import { SESSION_COOKIE } from "../shared/const";

const KEY_LENGTH = 32;

/** `scrypt:<salt>:<hash>` — self-describing so the parameters can evolve. */
export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, KEY_LENGTH).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expected] = parts;
  const candidate = scryptSync(pin, salt, KEY_LENGTH);
  const expectedBuffer = Buffer.from(expected, "hex");
  if (candidate.length !== expectedBuffer.length) return false;
  return timingSafeEqual(candidate, expectedBuffer);
}

export function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export type SessionUser = {
  id: number;
  phone: string;
  fullName: string;
  role: "customer" | "staff";
  creditScore: number;
  creditLimit: number;
  walletBalance: number;
  monthlyInflow: number;
  tenureMonths: number;
};

/** Bearer token (iframe-safe fallback) takes priority over the cookie. */
export function readSessionToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  const raw = req.headers.cookie;
  if (!raw) return null;
  try {
    return parseCookie(raw)[SESSION_COOKIE] ?? null;
  } catch {
    return null;
  }
}
