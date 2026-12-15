import { DEMO_CUSTOMER, DEMO_STAFF, SESSION_COOKIE, SESSION_TTL_MS, UNAUTHED_ERR_MSG } from "../../shared/const";
import { normalisePhone, profileForPhone } from "../../shared/eligibility";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "../_core/cookies";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { createSessionToken, hashPin, verifyPin } from "../auth";
import {
  createSession,
  createUser,
  deleteSession,
  findUserByPhone,
  touchUser,
} from "../db";

const attempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60_000;

function assertNotLocked(phone: string) {
  const record = attempts.get(phone);
  if (record && record.lockedUntil > Date.now()) {
    const seconds = Math.ceil((record.lockedUntil - Date.now()) / 1000);
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: `Too many attempts. Try again in ${seconds}s.`,
    });
  }
}

function recordFailure(phone: string) {
  const record = attempts.get(phone) ?? { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCK_MS;
    record.count = 0;
  }
  attempts.set(phone, record);
}

function clearFailures(phone: string) {
  attempts.delete(phone);
}

const phoneSchema = z
  .string()
  .trim()
  .min(9)
  .max(20)
  .transform((value, ctx) => {
    const normalised = normalisePhone(value);
    if (!normalised) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Kenyan mobile number" });
      return z.NEVER;
    }
    return normalised;
  });

const pinSchema = z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits");

function sessionPayload(user: {
  id: number;
  phone: string;
  fullName: string;
  role: "customer" | "staff";
  creditScore: number;
  creditLimit: number;
  walletBalance: number;
  monthlyInflow: number;
  tenureMonths: number;
}) {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    creditScore: user.creditScore,
    creditLimit: user.creditLimit,
    walletBalance: user.walletBalance,
    monthlyInflow: user.monthlyInflow,
    tenureMonths: user.tenureMonths,
  };
}

export const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    try {
      await touchUser(ctx.user.id);
    } catch {
      // A last-seen write failure must not break the session.
    }
    return ctx.user;
  }),

  demoAccounts: publicProcedure.query(() => ({
    staff: DEMO_STAFF,
    customer: DEMO_CUSTOMER,
  })),

  login: publicProcedure
    .input(z.object({ phone: phoneSchema, pin: pinSchema }))
    .mutation(async ({ ctx, input }) => {
      assertNotLocked(input.phone);
      const user = await findUserByPhone(input.phone);
      if (!user || !verifyPin(input.pin, user.pinHash)) {
        recordFailure(input.phone);
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Phone number or PIN is incorrect." });
      }
      clearFailures(input.phone);

      const token = createSessionToken();
      await createSession(user.id, token, new Date(Date.now() + SESSION_TTL_MS));
      ctx.res.cookie(SESSION_COOKIE, token, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: SESSION_TTL_MS,
      });
      await touchUser(user.id);
      return { token, user: sessionPayload(user) };
    }),

  register: publicProcedure
    .input(
      z.object({
        fullName: z.string().trim().min(3, "Enter your full name").max(120),
        phone: phoneSchema,
        pin: pinSchema,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await findUserByPhone(input.phone);
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "That number already has an account. Sign in instead.",
        });
      }

      const profile = profileForPhone(input.phone);
      const userId = await createUser({
        phone: input.phone,
        fullName: input.fullName,
        pinHash: hashPin(input.pin),
        role: "customer",
        creditScore: profile.creditScore,
        creditLimit: profile.creditLimit,
        walletBalance: profile.walletBalance,
        monthlyInflow: profile.monthlyInflow,
        tenureMonths: profile.tenureMonths,
      });

      const token = createSessionToken();
      await createSession(userId, token, new Date(Date.now() + SESSION_TTL_MS));
      ctx.res.cookie(SESSION_COOKIE, token, {
        ...getSessionCookieOptions(ctx.req),
        maxAge: SESSION_TTL_MS,
      });

      return {
        token,
        user: sessionPayload({
          id: userId,
          phone: input.phone,
          fullName: input.fullName,
          role: "customer",
          ...profile,
        }),
      };
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    if (ctx.sessionToken) {
      await deleteSession(ctx.sessionToken);
    }
    ctx.res.clearCookie(SESSION_COOKIE, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
    return { success: true } as const;
  }),
});
