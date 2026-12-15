import { STATUS_META, type LoanStatus } from "../../shared/status";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { staffProcedure, router } from "../_core/trpc";
import {
  decideApplication,
  findApplicationByReference,
  getApplicationDocuments,
  getApplicationEvents,
  getApplicationRepayments,
  getOpsStats,
  listOpsApplications,
  markDisbursed,
  startReview,
} from "../db";

const statusFilter = z.enum([
  "all",
  "submitted",
  "under_review",
  "approved",
  "declined",
  "disbursed",
  "closed",
]);

function asTrpcError(error: unknown): never {
  const message = error instanceof Error ? error.message : "Something went wrong";
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

export const opsRouter = router({
  queue: staffProcedure
    .input(z.object({ status: statusFilter.default("all"), search: z.string().trim().max(80).optional() }))
    .query(async ({ input }) => {
      const rows = await listOpsApplications({ status: input.status, search: input.search });
      return rows.map((row) => ({
        ...row,
        statusMeta: STATUS_META[row.application.status as LoanStatus],
      }));
    }),

  stats: staffProcedure.query(() => getOpsStats()),

  application: staffProcedure
    .input(z.object({ reference: z.string().trim().min(4).max(16) }))
    .query(async ({ input }) => {
      const found = await findApplicationByReference(input.reference.toUpperCase());
      if (!found) throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });

      const [events, docs, schedule] = await Promise.all([
        getApplicationEvents(found.application.id),
        getApplicationDocuments(found.application.id),
        getApplicationRepayments(found.application.id),
      ]);

      return {
        application: found.application,
        statusMeta: STATUS_META[found.application.status as LoanStatus],
        applicant: {
          id: found.user.id,
          fullName: found.user.fullName,
          phone: found.user.phone,
          creditScore: found.user.creditScore,
          creditLimit: found.user.creditLimit,
          walletBalance: found.user.walletBalance,
          monthlyInflow: found.user.monthlyInflow,
          tenureMonths: found.user.tenureMonths,
          memberSince: found.user.createdAt,
        },
        events,
        documents: docs.map((doc) => ({
          id: doc.id,
          kind: doc.kind,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          size: doc.size,
        })),
        repayments: schedule,
      };
    }),

  startReview: staffProcedure
    .input(z.object({ applicationId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      try {
        await startReview(input.applicationId, ctx.user);
      } catch (error) {
        asTrpcError(error);
      }
      return { success: true } as const;
    }),

  decide: staffProcedure
    .input(
      z.object({
        applicationId: z.number().int().positive(),
        outcome: z.enum(["approved", "declined"]),
        note: z.string().trim().max(600),
        amount: z.number().int().positive().optional(),
        termMonths: z.number().int().min(1).max(24).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const quote = await decideApplication(input.applicationId, ctx.user, input);
        return { success: true, quote } as const;
      } catch (error) {
        asTrpcError(error);
      }
    }),

  disburse: staffProcedure
    .input(z.object({ applicationId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      try {
        await markDisbursed(input.applicationId, ctx.user);
      } catch (error) {
        asTrpcError(error);
      }
      return { success: true } as const;
    }),
});
