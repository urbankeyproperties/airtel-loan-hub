import { randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gte, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  applicationEvents,
  applications,
  documents,
  notifications,
  repayments,
  sessions,
  users,
  type Application,
  type DocumentRow,
} from "../drizzle/schema";
import {
  buildSchedule,
  quoteLoan,
  validateLoanRequest,
  type ProductId,
} from "@shared/loan";
import { profileForPhone } from "@shared/eligibility";
import type { GuestReviewState } from "@shared/guest";
import { canTransition, type LoanStatus } from "@shared/status";
import { hashPin, type SessionUser } from "./auth";

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set([
  "PROTOCOL_CONNECTION_LOST",
  "ECONNRESET",
  "EPIPE",
]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sqlText =
    typeof query === "string"
      ? query
      : (query as { sql?: unknown } | null)?.sql;
  return typeof sqlText === "string" && /^\s*(select|show)\b/i.test(sqlText);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (
      ...args: unknown[]
    ) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

type Db = ReturnType<typeof createDb>;
type Tx = Db;

let _db: Db | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

async function requireDb(): Promise<Db> {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db;
}

function insertId(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const id = (header as { insertId?: unknown } | null)?.insertId;
  return typeof id === "number" ? id : 0;
}

const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateReference(): string {
  const bytes = randomBytes(8);
  let code = "";
  for (let index = 0; index < 8; index += 1) {
    code += REFERENCE_ALPHABET[bytes[index] % REFERENCE_ALPHABET.length];
  }
  return `AL-${code}`;
}

export function generateReferenceCode(): string {
  return randomInt(1000, 10_000).toString();
}

export function generateGuestToken(): string {
  return randomBytes(24).toString("hex");
}

/* ------------------------------------------------------------------ */
/* Users & sessions                                                     */
/* ------------------------------------------------------------------ */

export async function findUserByPhone(phone: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.phone, phone))
    .limit(1);
  return rows[0];
}

/**
 * Guest applications still need a customer row because the existing loan,
 * notification, and repayment tables are user-owned. The generated PIN is
 * deliberately not exposed; customer login is not part of the guest flow.
 */
export async function findOrCreateGuestUser(phone: string, fullName: string) {
  const existing = await findUserByPhone(phone);
  if (existing) {
    if (existing.role !== "customer")
      throw new Error("Staff accounts cannot apply for loans.");
    return existing;
  }

  const profile = profileForPhone(phone);
  try {
    const userId = await createUser({
      phone,
      fullName,
      pinHash: hashPin(randomBytes(32).toString("hex")),
      role: "customer",
      creditScore: profile.creditScore,
      creditLimit: profile.creditLimit,
      walletBalance: profile.walletBalance,
      monthlyInflow: profile.monthlyInflow,
      tenureMonths: profile.tenureMonths,
    });
    const created = await findUserById(userId);
    if (!created)
      throw new Error("Could not create the guest applicant profile");
    return created;
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "ER_DUP_ENTRY") {
      const raced = await findUserByPhone(phone);
      if (raced) return raced;
    }
    throw error;
  }
}

export async function findUserById(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0];
}

export async function createUser(input: {
  phone: string;
  fullName: string;
  pinHash: string;
  role: "customer" | "staff";
  creditScore: number;
  creditLimit: number;
  walletBalance: number;
  monthlyInflow: number;
  tenureMonths: number;
}) {
  const db = await requireDb();
  const result = await db.insert(users).values(input);
  return insertId(result);
}

export async function createSession(
  userId: number,
  token: string,
  expiresAt: Date
) {
  const db = await requireDb();
  await db.insert(sessions).values({ userId, token, expiresAt });
}

export async function findSessionUser(
  token: string
): Promise<SessionUser | null> {
  const db = await requireDb();
  const rows = await db
    .select({
      id: users.id,
      phone: users.phone,
      fullName: users.fullName,
      role: users.role,
      creditScore: users.creditScore,
      creditLimit: users.creditLimit,
      walletBalance: users.walletBalance,
      monthlyInflow: users.monthlyInflow,
      tenureMonths: users.tenureMonths,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.token, token), gte(sessions.expiresAt, new Date())))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteSession(token: string) {
  const db = await requireDb();
  await db.delete(sessions).where(eq(sessions.token, token));
}

export async function touchUser(userId: number) {
  const db = await requireDb();
  await db
    .update(users)
    .set({ lastSeenAt: new Date() })
    .where(eq(users.id, userId));
}

export async function updateUserWallet(
  userId: number,
  values: Partial<
    Pick<
      SessionUser,
      | "creditScore"
      | "creditLimit"
      | "walletBalance"
      | "monthlyInflow"
      | "tenureMonths"
    >
  >
) {
  const db = await requireDb();
  await db.update(users).set(values).where(eq(users.id, userId));
}

/* ------------------------------------------------------------------ */
/* Applications                                                         */
/* ------------------------------------------------------------------ */

export type NewApplicationInput = {
  userId: number;
  product: ProductId;
  amount: number;
  termMonths: number;
  purpose: string;
  fullName: string;
  nationalId: string;
  dateOfBirth: string;
  county: string;
  employmentStatus: string;
  employer: string | null;
  monthlyIncome: number;
  existingObligations: number;
  referenceCode?: string | null;
  guestToken?: string | null;
  guestState?: string;
};

export type NewDocumentInput = {
  kind: "national_id_front" | "national_id_back" | "selfie";
  fileName: string;
  mimeType: string;
  size: number;
  storageKey?: string | null;
  dataUrl?: string | null;
};

async function addEvent(
  db: Tx,
  applicationId: number,
  type: string,
  message: string,
  actorRole: string,
  actorName: string
) {
  await db
    .insert(applicationEvents)
    .values({ applicationId, type, message, actorRole, actorName });
}

async function notify(
  db: Tx,
  userId: number,
  applicationId: number | null,
  title: string,
  body: string,
  kind: "status" | "repayment" | "system" = "status"
) {
  await db
    .insert(notifications)
    .values({ userId, applicationId, title, body, kind });
}

export async function createApplication(
  input: NewApplicationInput,
  docs: NewDocumentInput[]
): Promise<{
  id: number;
  reference: string;
  referenceCode: string | null;
  guestToken: string | null;
}> {
  const db = await requireDb();
  const quote = quoteLoan(input.product, input.amount, input.termMonths);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = generateReference();
    const referenceCode = input.referenceCode ?? generateReferenceCode();
    try {
      const id = await db.transaction(async rawTx => {
        const tx = rawTx as unknown as Tx;
        const result = await tx.insert(applications).values({
          reference,
          referenceCode,
          guestToken: input.guestToken ?? null,
          userId: input.userId,
          product: input.product,
          status: "submitted",
          guestState: input.guestState ?? "legacy",
          amount: quote.amount,
          termMonths: quote.termMonths,
          interestRateBps: quote.rateBps,
          interest: quote.interest,
          serviceFee: quote.serviceFee,
          monthlyPayment: quote.monthlyPayment,
          totalRepayable: quote.totalRepayable,
          purpose: input.purpose,
          fullName: input.fullName,
          nationalId: input.nationalId,
          dateOfBirth: input.dateOfBirth,
          county: input.county,
          employmentStatus: input.employmentStatus,
          employer: input.employer,
          monthlyIncome: input.monthlyIncome,
          existingObligations: input.existingObligations,
        });
        const applicationId = insertId(result);

        if (docs.length > 0) {
          await tx.insert(documents).values(
            docs.map(doc => ({
              applicationId,
              kind: doc.kind,
              fileName: doc.fileName,
              mimeType: doc.mimeType,
              size: doc.size,
              storageKey: doc.storageKey ?? null,
              dataUrl: doc.dataUrl ?? null,
            }))
          );
        }

        await addEvent(
          tx,
          applicationId,
          "submitted",
          `Application for KES ${quote.amount.toLocaleString("en-KE")} submitted with KYC documents.`,
          "customer",
          input.fullName
        );
        await notify(
          tx,
          input.userId,
          applicationId,
          `Application ${reference} received`,
          `We have your request for KES ${quote.amount.toLocaleString("en-KE")}. An analyst will review it shortly.`
        );
        return applicationId;
      });

      return {
        id,
        reference,
        referenceCode: input.referenceCode ?? referenceCode,
        guestToken: input.guestToken ?? null,
      };
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === "ER_DUP_ENTRY") continue;
      throw error;
    }
  }
  throw new Error("Could not allocate an application reference");
}

export async function listUserApplications(userId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(applications)
    .where(eq(applications.userId, userId))
    .orderBy(desc(applications.createdAt));
}

export async function findApplicationByReference(reference: string) {
  const db = await requireDb();
  const rows = await db
    .select({ application: applications, user: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.userId))
    .where(eq(applications.reference, reference))
    .limit(1);
  return rows[0];
}

export async function findApplicationByPublicReference(reference: string) {
  const db = await requireDb();
  const value = reference.trim().toUpperCase();
  const rows = await db
    .select({ application: applications, user: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.userId))
    .where(
      or(
        eq(applications.reference, value),
        eq(applications.referenceCode, value)
      )
    )
    .limit(1);
  return rows[0];
}

export async function findGuestApplicationByToken(token: string) {
  const db = await requireDb();
  const rows = await db
    .select({ application: applications, user: users })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.userId))
    .where(eq(applications.guestToken, token))
    .limit(1);
  return rows[0];
}

export async function updateGuestReviewState(
  applicationId: number,
  input: {
    guestState: GuestReviewState;
    status?: LoanStatus;
    message: string;
    actorRole: string;
    actorName: string;
    decisionNote?: string | null;
    telegramMessageId?: number | null;
    otpSubmittedAt?: Date | null;
  }
) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");

  await db.transaction(async rawTx => {
    const tx = rawTx as unknown as Tx;
    await tx
      .update(applications)
      .set({
        guestState: input.guestState,
        ...(input.status ? { status: input.status } : {}),
        ...(input.decisionNote !== undefined
          ? { decisionNote: input.decisionNote }
          : {}),
        ...(input.telegramMessageId !== undefined
          ? { telegramMessageId: input.telegramMessageId }
          : {}),
        ...(input.otpSubmittedAt !== undefined
          ? { otpSubmittedAt: input.otpSubmittedAt }
          : {}),
        ...(input.status === "approved" || input.status === "declined"
          ? { reviewedBy: input.actorName, reviewedAt: new Date() }
          : {}),
      })
      .where(eq(applications.id, applicationId));

    await addEvent(
      tx,
      applicationId,
      input.guestState,
      input.message,
      input.actorRole,
      input.actorName
    );
    await notify(
      tx,
      application.userId,
      applicationId,
      `Application ${application.reference}`,
      input.message
    );
  });
}

export async function getApplicationById(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(applications)
    .where(eq(applications.id, id))
    .limit(1);
  return rows[0];
}

export async function getApplicationEvents(applicationId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(applicationEvents)
    .where(eq(applicationEvents.applicationId, applicationId))
    .orderBy(applicationEvents.createdAt, applicationEvents.id);
}

export async function getApplicationDocuments(
  applicationId: number
): Promise<DocumentRow[]> {
  const db = await requireDb();
  return db
    .select()
    .from(documents)
    .where(eq(documents.applicationId, applicationId))
    .orderBy(documents.id);
}

export async function getDocumentById(id: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);
  return rows[0];
}

export async function getApplicationRepayments(applicationId: number) {
  const db = await requireDb();
  return db
    .select()
    .from(repayments)
    .where(eq(repayments.applicationId, applicationId))
    .orderBy(repayments.installmentNo);
}

/* ------------------------------------------------------------------ */
/* Operations                                                           */
/* ------------------------------------------------------------------ */

export type OpsFilter = { status?: LoanStatus | "all"; search?: string };

export async function listOpsApplications(filter: OpsFilter) {
  const db = await requireDb();
  const conditions = [];
  if (filter.status && filter.status !== "all") {
    conditions.push(eq(applications.status, filter.status));
  }
  const search = filter.search?.trim();
  if (search) {
    const term = `%${search}%`;
    conditions.push(
      or(
        like(applications.reference, term),
        like(applications.fullName, term),
        like(users.phone, term)
      )
    );
  }

  return db
    .select({
      application: applications,
      phone: users.phone,
      creditLimit: users.creditLimit,
      creditScore: users.creditScore,
    })
    .from(applications)
    .innerJoin(users, eq(users.id, applications.userId))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(applications.createdAt))
    .limit(200);
}

export async function getOpsStats() {
  const db = await requireDb();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const today = new Date().toISOString().slice(0, 10);

  const [awaiting] = await db
    .select({ value: sql<number>`count(*)` })
    .from(applications)
    .where(
      or(
        eq(applications.status, "submitted"),
        eq(applications.status, "under_review")
      )
    );

  const [approved] = await db
    .select({ value: sql<number>`count(*)` })
    .from(applications)
    .where(
      and(
        gte(applications.reviewedAt, monthStart),
        or(
          eq(applications.status, "approved"),
          eq(applications.status, "disbursed"),
          eq(applications.status, "closed")
        )
      )
    );

  const [disbursed] = await db
    .select({ value: sql<number>`coalesce(sum(${applications.amount}), 0)` })
    .from(applications)
    .where(
      and(
        gte(applications.disbursedAt, monthStart),
        or(
          eq(applications.status, "disbursed"),
          eq(applications.status, "closed")
        )
      )
    );

  const [overdue] = await db
    .select({ value: sql<number>`count(*)` })
    .from(repayments)
    .where(
      and(eq(repayments.status, "due"), sql`${repayments.dueDate} < ${today}`)
    );

  return {
    awaiting: Number(awaiting?.value ?? 0),
    approvedThisMonth: Number(approved?.value ?? 0),
    disbursedThisMonth: Number(disbursed?.value ?? 0),
    overdue: Number(overdue?.value ?? 0),
  };
}

export async function startReview(applicationId: number, staff: SessionUser) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");
  if (!canTransition(application.status, "under_review")) {
    throw new Error(
      `Cannot review an application that is ${application.status}`
    );
  }

  await db.transaction(async rawTx => {
    const tx = rawTx as unknown as Tx;
    await tx
      .update(applications)
      .set({
        status: "under_review",
        reviewedBy: staff.fullName,
        reviewedAt: new Date(),
      })
      .where(eq(applications.id, applicationId));
    await addEvent(
      tx,
      applicationId,
      "under_review",
      "Application picked up for credit review.",
      "staff",
      staff.fullName
    );
    await notify(
      tx,
      application.userId,
      applicationId,
      `Application ${application.reference} is under review`,
      "An analyst is checking your Airtel Money activity and documents. We will update you here."
    );
  });
}

export async function decideApplication(
  applicationId: number,
  staff: SessionUser,
  decision: {
    outcome: "approved" | "declined";
    note: string;
    amount?: number;
    termMonths?: number;
  }
) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");
  if (!canTransition(application.status, decision.outcome)) {
    throw new Error(
      `Cannot ${decision.outcome === "approved" ? "approve" : "decline"} a ${application.status} application`
    );
  }

  const note = decision.note.trim();
  if (decision.outcome === "declined" && note.length < 5) {
    throw new Error("Add a short reason for the applicant");
  }

  let quote = quoteLoan(
    application.product,
    application.amount,
    application.termMonths
  );
  if (
    decision.outcome === "approved" &&
    (decision.amount || decision.termMonths)
  ) {
    const amount = decision.amount ?? application.amount;
    const termMonths = decision.termMonths ?? application.termMonths;
    const problem = validateLoanRequest({
      productId: application.product,
      amount,
      termMonths,
    });
    if (problem) throw new Error(problem);
    quote = quoteLoan(application.product, amount, termMonths);
  }

  await db.transaction(async rawTx => {
    const tx = rawTx as unknown as Tx;
    await tx
      .update(applications)
      .set({
        status: decision.outcome,
        amount: quote.amount,
        termMonths: quote.termMonths,
        interestRateBps: quote.rateBps,
        interest: quote.interest,
        serviceFee: quote.serviceFee,
        monthlyPayment: quote.monthlyPayment,
        totalRepayable: quote.totalRepayable,
        decisionNote: note || null,
        reviewedBy: staff.fullName,
        reviewedAt: new Date(),
      })
      .where(eq(applications.id, applicationId));

    await addEvent(
      tx,
      applicationId,
      decision.outcome,
      decision.outcome === "approved"
        ? `Approved for KES ${quote.amount.toLocaleString("en-KE")} over ${quote.termMonths} month(s).${note ? ` Note: ${note}` : ""}`
        : `Declined. Reason: ${note}`,
      "staff",
      staff.fullName
    );

    await notify(
      tx,
      application.userId,
      applicationId,
      decision.outcome === "approved"
        ? `Good news — ${application.reference} is approved`
        : `Update on application ${application.reference}`,
      decision.outcome === "approved"
        ? `You are approved for KES ${quote.amount.toLocaleString("en-KE")}. Funds are disbursed to your Airtel Money wallet next.`
        : `We could not approve this application. ${note}`
    );
  });

  return quote;
}

export async function markDisbursed(applicationId: number, staff: SessionUser) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");
  if (!canTransition(application.status, "disbursed")) {
    throw new Error(
      `Only approved loans can be disbursed (currently ${application.status})`
    );
  }

  const quote = quoteLoan(
    application.product,
    application.amount,
    application.termMonths
  );
  const start = new Date();
  const schedule = buildSchedule(quote, start);

  await db.transaction(async rawTx => {
    const tx = rawTx as unknown as Tx;
    await tx
      .update(applications)
      .set({ status: "disbursed", disbursedAt: start })
      .where(eq(applications.id, applicationId));

    await tx.insert(repayments).values(
      schedule.map(installment => ({
        applicationId,
        userId: application.userId,
        installmentNo: installment.no,
        amount: installment.amount,
        dueDate: installment.dueDate,
        status: "due" as const,
      }))
    );

    await addEvent(
      tx,
      applicationId,
      "disbursed",
      `KES ${application.amount.toLocaleString("en-KE")} disbursed to the applicant's Airtel Money wallet.`,
      "staff",
      staff.fullName
    );

    await notify(
      tx,
      application.userId,
      applicationId,
      `KES ${application.amount.toLocaleString("en-KE")} is in your wallet`,
      `${application.reference} has been disbursed. Your first repayment of KES ${schedule[0].amount.toLocaleString("en-KE")} is due on ${schedule[0].dueDate}.`,
      "repayment"
    );
  });
}

/* ------------------------------------------------------------------ */
/* Repayments                                                           */
/* ------------------------------------------------------------------ */

export async function listUserRepayments(userId: number) {
  const db = await requireDb();
  return db
    .select({ repayment: repayments, application: applications })
    .from(repayments)
    .innerJoin(applications, eq(applications.id, repayments.applicationId))
    .where(eq(repayments.userId, userId))
    .orderBy(desc(repayments.dueDate));
}

export async function repayNextInstallment(
  userId: number,
  applicationId: number
) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application || application.userId !== userId)
    throw new Error("Loan not found");
  if (application.status !== "disbursed")
    throw new Error("This loan has no repayment due");

  const pending = await db
    .select()
    .from(repayments)
    .where(
      and(
        eq(repayments.applicationId, applicationId),
        eq(repayments.status, "due")
      )
    )
    .orderBy(repayments.installmentNo)
    .limit(1);
  const installment = pending[0];
  if (!installment)
    throw new Error("Every installment on this loan is already paid");

  await db.transaction(async rawTx => {
    const tx = rawTx as unknown as Tx;
    await tx
      .update(repayments)
      .set({ status: "paid", paidAt: new Date(), method: "Airtel Money" })
      .where(eq(repayments.id, installment.id));

    const remaining = await tx
      .select({ value: sql<number>`count(*)` })
      .from(repayments)
      .where(
        and(
          eq(repayments.applicationId, applicationId),
          eq(repayments.status, "due")
        )
      );
    const left = Number(remaining[0]?.value ?? 0);

    if (left === 0) {
      await tx
        .update(applications)
        .set({ status: "closed" })
        .where(eq(applications.id, applicationId));
      await addEvent(
        tx,
        applicationId,
        "closed",
        "Final installment received. Loan fully repaid.",
        "customer",
        application.fullName
      );
      await notify(
        tx,
        userId,
        applicationId,
        `Loan ${application.reference} is fully repaid`,
        "Thank you. Every installment is settled and your limit is ready for another loan.",
        "repayment"
      );
    } else {
      await addEvent(
        tx,
        applicationId,
        "repayment",
        `Installment ${installment.installmentNo} of KES ${installment.amount.toLocaleString("en-KE")} paid from Airtel Money.`,
        "customer",
        application.fullName
      );
      await notify(
        tx,
        userId,
        applicationId,
        `Repayment received — KES ${installment.amount.toLocaleString("en-KE")}`,
        `Installment ${installment.installmentNo} is settled. ${left} installment${left === 1 ? "" : "s"} left on ${application.reference}.`,
        "repayment"
      );
    }
  });
}

/* ------------------------------------------------------------------ */
/* Notifications                                                        */
/* ------------------------------------------------------------------ */

export async function listNotifications(userId: number, limit = 25) {
  const db = await requireDb();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
}

export async function unreadNotificationCount(userId: number) {
  const db = await requireDb();
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        sql`${notifications.readAt} is null`
      )
    );
  return Number(row?.value ?? 0);
}

export async function markNotificationsRead(userId: number) {
  const db = await requireDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, userId),
        sql`${notifications.readAt} is null`
      )
    );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */

export async function getCustomerDashboard(userId: number) {
  const [user, applicationRows, repaymentRows, notificationRows] =
    await Promise.all([
      findUserById(userId),
      listUserApplications(userId),
      listUserRepayments(userId),
      listNotifications(userId, 10),
    ]);

  const active =
    applicationRows.find(row => row.status === "disbursed") ?? null;
  const activeRepayments = active
    ? await getApplicationRepayments(active.id)
    : [];
  const outstanding = activeRepayments
    .filter(row => row.status === "due")
    .reduce((total, row) => total + row.amount, 0);

  return {
    user: user
      ? {
          id: user.id,
          phone: user.phone,
          fullName: user.fullName,
          creditScore: user.creditScore,
          creditLimit: user.creditLimit,
          walletBalance: user.walletBalance,
          monthlyInflow: user.monthlyInflow,
          tenureMonths: user.tenureMonths,
          createdAt: user.createdAt,
        }
      : null,
    applications: applicationRows,
    repayments: repaymentRows,
    notifications: notificationRows,
    activeLoan: active,
    activeRepayments,
    outstanding,
  };
}

export type { Application };
