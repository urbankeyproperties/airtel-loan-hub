import { normalisePhone, offerForProfile, profileForPhone, type WalletProfile } from "@shared/eligibility";
import { PRODUCTS, PRODUCT_MAP, quoteLoan, validateLoanRequest, type ProductId } from "@shared/loan";
import { STATUS_META, TRACK_STAGES, type LoanStatus } from "@shared/status";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import {
  createApplication,
  findApplicationByReference,
  getApplicationDocuments,
  getApplicationEvents,
  getApplicationRepayments,
  getCustomerDashboard,
  getApplicationById,
  getDocumentById,
  listNotifications,
  listUserApplications,
  markNotificationsRead,
  repayNextInstallment,
  unreadNotificationCount,
  type NewDocumentInput,
} from "../db";
import { storageGetSignedUrl, storagePutPrivate } from "../storage";

const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

const productSchema = z.enum(["express", "flex", "plus"]);

const documentSchema = z.object({
  kind: z.enum(["national_id_front", "national_id_back", "selfie"]),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(100),
  size: z.number().int().positive().max(MAX_DOCUMENT_BYTES),
  dataUrl: z.string().min(32).max(6_500_000),
});

function documentMeta(doc: {
  id: number;
  kind: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}) {
  return {
    id: doc.id,
    kind: doc.kind,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: doc.size,
    createdAt: doc.createdAt,
  };
}

async function storeDocument(userId: number, doc: z.infer<typeof documentSchema>): Promise<NewDocumentInput> {
  const match = /^data:([\w.+-]+\/[\w.+-]+);base64,(.+)$/.exec(doc.dataUrl);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "That file could not be read." });
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength > MAX_DOCUMENT_BYTES) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Each document must be 4 MB or smaller." });
  }

  const base = {
    kind: doc.kind,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: buffer.byteLength,
  };

  try {
    const { key } = await storagePutPrivate(
      `kyc/${userId}/${Date.now()}-${doc.kind}`,
      buffer,
      doc.mimeType,
    );
    return { ...base, storageKey: key };
  } catch (error) {
    console.warn("[Storage] Private upload failed, keeping document inline", error);
    return { ...base, dataUrl: doc.dataUrl };
  }
}

function eligibilityPayload(profile: WalletProfile) {
  return {
    profile,
    offers: PRODUCTS.map((product) => ({
      productId: product.id,
      name: product.name,
      minAmount: product.minAmount,
      maxAmount: product.maxAmount,
      available: offerForProfile(profile, product),
      terms: product.terms,
    })),
  };
}

function maskName(fullName: string): string {
  const [first, ...rest] = fullName.trim().split(/\s+/);
  const initial = rest[0]?.[0] ? `${rest[0][0].toUpperCase()}.` : "";
  return [first, initial].filter(Boolean).join(" ");
}

export const loansRouter = router({
  eligibility: publicProcedure
    .input(z.object({ phone: z.string().trim().max(20).optional() }).optional())
    .query(({ ctx, input }) => {
      if (input?.phone) {
        const normalised = normalisePhone(input.phone);
        if (!normalised) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid Kenyan mobile number." });
        }
        return { ...eligibilityPayload(profileForPhone(normalised)), phone: normalised };
      }
      if (!ctx.user) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Enter your Airtel Money number." });
      }
      return {
        ...eligibilityPayload({
          creditScore: ctx.user.creditScore,
          walletBalance: ctx.user.walletBalance,
          monthlyInflow: ctx.user.monthlyInflow,
          tenureMonths: ctx.user.tenureMonths,
          creditLimit: ctx.user.creditLimit,
          band: profileForPhone(ctx.user.phone).band,
        }),
        phone: ctx.user.phone,
      };
    }),

  submitApplication: protectedProcedure
    .input(
      z.object({
        productId: productSchema,
        amount: z.number().int().positive(),
        termMonths: z.number().int().min(1).max(24),
        purpose: z.string().trim().min(3, "Tell us what the loan is for").max(160),
        fullName: z.string().trim().min(3, "Enter your full name").max(120),
        nationalId: z.string().trim().regex(/^\d{7,8}$/, "Enter a valid 7 or 8 digit national ID"),
        dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth"),
        county: z.string().trim().min(2, "Choose your county").max(60),
        employmentStatus: z.enum(["employed", "self_employed", "business_owner", "student", "unemployed"]),
        employer: z.string().trim().max(120).optional(),
        monthlyIncome: z.number().int().min(1_000, "Monthly income must be at least KES 1,000").max(10_000_000),
        existingObligations: z.number().int().min(0).max(10_000_000),
        documents: z.array(documentSchema).min(2, "Attach your ID and a selfie").max(3),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "customer") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Staff accounts cannot apply for loans." });
      }

      const problem = validateLoanRequest(
        { productId: input.productId, amount: input.amount, termMonths: input.termMonths },
        ctx.user.creditLimit,
      );
      if (problem) throw new TRPCError({ code: "BAD_REQUEST", message: problem });

      const birth = new Date(`${input.dateOfBirth}T00:00:00Z`);
      if (Number.isNaN(birth.getTime())) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid date of birth." });
      }
      const age = (Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
      if (age < 18) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You must be at least 18 to borrow." });
      }
      if (age > 100) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Check your date of birth." });
      }

      const kinds = new Set(input.documents.map((doc) => doc.kind));
      if (!kinds.has("national_id_front") || !kinds.has("selfie")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Attach your national ID and a selfie." });
      }

      const stored = await Promise.all(input.documents.map((doc) => storeDocument(ctx.user.id, doc)));

      const { reference } = await createApplication(
        {
          userId: ctx.user.id,
          product: input.productId,
          amount: input.amount,
          termMonths: input.termMonths,
          purpose: input.purpose,
          fullName: input.fullName,
          nationalId: input.nationalId,
          dateOfBirth: input.dateOfBirth,
          county: input.county,
          employmentStatus: input.employmentStatus,
          employer: input.employer?.trim() ? input.employer.trim() : null,
          monthlyIncome: input.monthlyIncome,
          existingObligations: input.existingObligations,
        },
        stored,
      );

      const quote = quoteLoan(input.productId, input.amount, input.termMonths);
      return { reference, quote };
    }),

  myApplications: protectedProcedure.query(async ({ ctx }) => {
    const rows = await listUserApplications(ctx.user.id);
    return rows.map((row) => ({
      ...row,
      monthlyPayment: row.monthlyPayment,
      statusMeta: STATUS_META[row.status as LoanStatus],
    }));
  }),

  application: protectedProcedure
    .input(z.object({ reference: z.string().trim().min(4).max(16) }))
    .query(async ({ ctx, input }) => {
      const found = await findApplicationByReference(input.reference.toUpperCase());
      if (!found || found.application.userId !== ctx.user.id) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Application not found" });
      }
      const [events, docs, schedule] = await Promise.all([
        getApplicationEvents(found.application.id),
        getApplicationDocuments(found.application.id),
        getApplicationRepayments(found.application.id),
      ]);
      return {
        application: found.application,
        applicant: { phone: found.user.phone, creditLimit: found.user.creditLimit, creditScore: found.user.creditScore },
        events,
        documents: docs.map(documentMeta),
        repayments: schedule,
      };
    }),

  dashboard: protectedProcedure.query(({ ctx }) => getCustomerDashboard(ctx.user.id)),

  notifications: protectedProcedure.query(async ({ ctx }) => {
    const [items, unread] = await Promise.all([
      listNotifications(ctx.user.id),
      unreadNotificationCount(ctx.user.id),
    ]);
    return { items, unread };
  }),

  markNotificationsRead: protectedProcedure.mutation(async ({ ctx }) => {
    await markNotificationsRead(ctx.user.id);
    return { success: true } as const;
  }),

  repay: protectedProcedure
    .input(z.object({ applicationId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      await repayNextInstallment(ctx.user.id, input.applicationId);
      return { success: true } as const;
    }),

  documentUrl: protectedProcedure
    .input(z.object({ documentId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const doc = await getDocumentById(input.documentId);
      if (!doc) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });

      const owner = await getApplicationById(doc.applicationId);
      if (!owner) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      if (ctx.user.role !== "staff" && owner.userId !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You cannot open this document." });
      }

      if (doc.storageKey) {
        const url = await storageGetSignedUrl(doc.storageKey, 600);
        return { url, fileName: doc.fileName, mimeType: doc.mimeType };
      }
      return { url: doc.dataUrl ?? "", fileName: doc.fileName, mimeType: doc.mimeType };
    }),

  track: publicProcedure
    .input(
      z.object({
        reference: z.string().trim().min(4).max(16),
        phone: z.string().trim().min(9).max(20),
      }),
    )
    .query(async ({ input }) => {
      const normalised = normalisePhone(input.phone);
      const found = await findApplicationByReference(input.reference.toUpperCase());
      if (!found || !normalised || found.user.phone !== normalised) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No application matches that reference and phone number.",
        });
      }

      const [events, schedule] = await Promise.all([
        getApplicationEvents(found.application.id),
        getApplicationRepayments(found.application.id),
      ]);

      const stageIndex = TRACK_STAGES.indexOf(found.application.status as LoanStatus);
      const product = PRODUCT_MAP[found.application.product as ProductId];

      return {
        reference: found.application.reference,
        status: found.application.status,
        statusMeta: STATUS_META[found.application.status as LoanStatus],
        stageIndex,
        applicant: maskName(found.application.fullName),
        product: { id: product.id, name: product.name },
        amount: found.application.amount,
        termMonths: found.application.termMonths,
        monthlyPayment: found.application.monthlyPayment,
        totalRepayable: found.application.totalRepayable,
        decisionNote: found.application.decisionNote,
        submittedAt: found.application.createdAt,
        reviewedAt: found.application.reviewedAt,
        disbursedAt: found.application.disbursedAt,
        events,
        nextDue: schedule.find((row) => row.status === "due") ?? null,
      };
    }),
});
