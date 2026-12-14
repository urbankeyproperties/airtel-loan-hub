import { COOKIE_NAME } from "@shared/const";
import { buildLoanReference, loanApplicationSchema } from "@shared/loan";
import { TRPCError } from "@trpc/server";
import { createLoanApplication } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const submissionAttempts = new Map<string, number[]>();

/**
 * Keeps a small in-memory record of recent submissions per connection so a
 * public form cannot be flooded. A multi-instance deployment would move this
 * to Redis; the limit is intentionally generous for shared network addresses.
 */
function canSubmit(key: string, now = Date.now()): boolean {
  const recent = (submissionAttempts.get(key) ?? []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS,
  );
  if (recent.length >= RATE_LIMIT_MAX) {
    submissionAttempts.set(key, recent);
    return false;
  }
  recent.push(now);
  submissionAttempts.set(key, recent);
  if (submissionAttempts.size > 5_000) {
    for (const [attemptKey, timestamps] of submissionAttempts) {
      if (timestamps.every((timestamp) => now - timestamp >= RATE_LIMIT_WINDOW_MS)) {
        submissionAttempts.delete(attemptKey);
      }
    }
  }
  return true;
}

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  loans: router({
    submit: publicProcedure
      .input(loanApplicationSchema)
      .mutation(async ({ ctx, input }) => {
        const clientKey = ctx.req.ip || ctx.req.socket.remoteAddress || "unknown";
        if (!canSubmit(clientKey)) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "Too many applications from this connection. Please try again in a few minutes.",
          });
        }

        const reference = buildLoanReference();
        await createLoanApplication({
          reference,
          fullName: input.fullName,
          phone: input.phone.replace(/\D/g, ""),
          amount: input.amount,
          repaymentMonths: input.repaymentMonths,
        });

        return { reference };
      }),
  }),
});

export type AppRouter = typeof appRouter;
