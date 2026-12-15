var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/const.ts
var SESSION_COOKIE, SESSION_TTL_DAYS, SESSION_TTL_MS, UNAUTHED_ERR_MSG, NOT_STAFF_ERR_MSG, DEMO_STAFF, DEMO_CUSTOMER;
var init_const = __esm({
  "shared/const.ts"() {
    "use strict";
    SESSION_COOKIE = "airloan_session";
    SESSION_TTL_DAYS = 30;
    SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1e3;
    UNAUTHED_ERR_MSG = "Please sign in to continue (10001)";
    NOT_STAFF_ERR_MSG = "This area is for Airtel Loan Hub staff only (10002)";
    DEMO_STAFF = { phone: "0700000000", pin: "2468", label: "Operations desk" };
    DEMO_CUSTOMER = { phone: "0712345678", pin: "1234", label: "Demo customer" };
  }
});

// server/auth.ts
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { parse as parseCookie } from "cookie";
function hashPin(pin) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, KEY_LENGTH).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
function verifyPin(pin, stored) {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expected] = parts;
  const candidate = scryptSync(pin, salt, KEY_LENGTH);
  const expectedBuffer = Buffer.from(expected, "hex");
  if (candidate.length !== expectedBuffer.length) return false;
  return timingSafeEqual(candidate, expectedBuffer);
}
function createSessionToken() {
  return randomBytes(32).toString("base64url");
}
function readSessionToken(req) {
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
var KEY_LENGTH;
var init_auth = __esm({
  "server/auth.ts"() {
    "use strict";
    init_const();
    KEY_LENGTH = 32;
  }
});

// drizzle/schema.ts
import {
  date,
  index,
  int,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar
} from "drizzle-orm/mysql-core";
var users, sessions, applications, documents, applicationEvents, repayments, notifications;
var init_schema = __esm({
  "drizzle/schema.ts"() {
    "use strict";
    users = mysqlTable(
      "users",
      {
        id: int("id").autoincrement().primaryKey(),
        phone: varchar("phone", { length: 20 }).notNull().unique(),
        fullName: varchar("fullName", { length: 120 }).notNull(),
        pinHash: varchar("pinHash", { length: 255 }).notNull(),
        role: mysqlEnum("role", ["customer", "staff"]).default("customer").notNull(),
        /** Wallet / credit model, derived from the phone number at sign-up. */
        creditScore: int("creditScore").default(600).notNull(),
        creditLimit: int("creditLimit").default(5e3).notNull(),
        walletBalance: int("walletBalance").default(0).notNull(),
        monthlyInflow: int("monthlyInflow").default(0).notNull(),
        tenureMonths: int("tenureMonths").default(0).notNull(),
        createdAt: timestamp("createdAt").defaultNow().notNull(),
        updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
        lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull()
      },
      (table) => [index("users_role_idx").on(table.role)]
    );
    sessions = mysqlTable(
      "sessions",
      {
        id: int("id").autoincrement().primaryKey(),
        token: varchar("token", { length: 64 }).notNull().unique(),
        userId: int("userId").notNull(),
        expiresAt: timestamp("expiresAt").notNull(),
        createdAt: timestamp("createdAt").defaultNow().notNull()
      },
      (table) => [index("sessions_user_idx").on(table.userId)]
    );
    applications = mysqlTable(
      "applications",
      {
        id: int("id").autoincrement().primaryKey(),
        reference: varchar("reference", { length: 16 }).notNull().unique(),
        /** Airtel Money transaction/reference ID supplied by the applicant. */
        transactionReference: varchar("transactionReference", { length: 120 }),
        /** Opaque browser token used for guest status polling; never shown in Telegram. */
        guestToken: varchar("guestToken", { length: 64 }).unique(),
        userId: int("userId").notNull(),
        product: mysqlEnum("product", ["express", "flex", "plus"]).notNull(),
        status: mysqlEnum("status", [
          "submitted",
          "under_review",
          "approved",
          "declined",
          "disbursed",
          "closed"
        ]).default("submitted").notNull(),
        /** Private workflow state used between the guest UI and Telegram reviewer. */
        guestState: varchar("guestState", { length: 32 }).default("awaiting_transaction_reference").notNull(),
        /** Requested terms. */
        amount: int("amount").notNull(),
        termMonths: int("termMonths").notNull(),
        interestRateBps: int("interestRateBps").notNull(),
        interest: int("interest").notNull(),
        serviceFee: int("serviceFee").notNull(),
        monthlyPayment: int("monthlyPayment").notNull(),
        totalRepayable: int("totalRepayable").notNull(),
        purpose: varchar("purpose", { length: 160 }).notNull(),
        /** Applicant snapshot (kept even if the profile later changes). */
        fullName: varchar("fullName", { length: 120 }).notNull(),
        nationalId: varchar("nationalId", { length: 20 }).notNull(),
        dateOfBirth: date("dateOfBirth", { mode: "string" }).notNull(),
        county: varchar("county", { length: 60 }).notNull(),
        employmentStatus: varchar("employmentStatus", { length: 40 }).notNull(),
        employer: varchar("employer", { length: 120 }),
        monthlyIncome: int("monthlyIncome").notNull(),
        existingObligations: int("existingObligations").default(0).notNull(),
        /** Decision + disbursement trail. */
        decisionNote: text("decisionNote"),
        reviewedBy: varchar("reviewedBy", { length: 120 }),
        reviewedAt: timestamp("reviewedAt"),
        disbursedAt: timestamp("disbursedAt"),
        telegramMessageId: int("telegramMessageId"),
        otpSubmittedAt: timestamp("otpSubmittedAt"),
        createdAt: timestamp("createdAt").defaultNow().notNull(),
        updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
      },
      (table) => [
        index("applications_user_idx").on(table.userId),
        index("applications_status_idx").on(table.status)
      ]
    );
    documents = mysqlTable(
      "documents",
      {
        id: int("id").autoincrement().primaryKey(),
        applicationId: int("applicationId").notNull(),
        kind: mysqlEnum("kind", [
          "national_id_front",
          "national_id_back",
          "selfie"
        ]).notNull(),
        fileName: varchar("fileName", { length: 255 }).notNull(),
        mimeType: varchar("mimeType", { length: 100 }).notNull(),
        size: int("size").notNull(),
        /** Private storage key; served only through short-lived signed URLs. */
        storageKey: varchar("storageKey", { length: 500 }),
        /** Fallback when object storage is unavailable (demo only). */
        dataUrl: mediumtext("dataUrl"),
        createdAt: timestamp("createdAt").defaultNow().notNull()
      },
      (table) => [index("documents_application_idx").on(table.applicationId)]
    );
    applicationEvents = mysqlTable(
      "application_events",
      {
        id: int("id").autoincrement().primaryKey(),
        applicationId: int("applicationId").notNull(),
        type: varchar("type", { length: 40 }).notNull(),
        message: text("message").notNull(),
        actorRole: varchar("actorRole", { length: 20 }).notNull(),
        actorName: varchar("actorName", { length: 120 }).notNull(),
        createdAt: timestamp("createdAt").defaultNow().notNull()
      },
      (table) => [index("events_application_idx").on(table.applicationId)]
    );
    repayments = mysqlTable(
      "repayments",
      {
        id: int("id").autoincrement().primaryKey(),
        applicationId: int("applicationId").notNull(),
        userId: int("userId").notNull(),
        installmentNo: int("installmentNo").notNull(),
        amount: int("amount").notNull(),
        dueDate: date("dueDate", { mode: "string" }).notNull(),
        paidAt: timestamp("paidAt"),
        status: mysqlEnum("status", ["due", "paid", "overdue"]).default("due").notNull(),
        method: varchar("method", { length: 40 }),
        createdAt: timestamp("createdAt").defaultNow().notNull()
      },
      (table) => [
        index("repayments_application_idx").on(table.applicationId),
        index("repayments_user_idx").on(table.userId)
      ]
    );
    notifications = mysqlTable(
      "notifications",
      {
        id: int("id").autoincrement().primaryKey(),
        userId: int("userId").notNull(),
        applicationId: int("applicationId"),
        title: varchar("title", { length: 160 }).notNull(),
        body: text("body").notNull(),
        kind: mysqlEnum("kind", ["status", "repayment", "system"]).default("status").notNull(),
        readAt: timestamp("readAt"),
        createdAt: timestamp("createdAt").defaultNow().notNull()
      },
      (table) => [index("notifications_user_idx").on(table.userId)]
    );
  }
});

// shared/loan.ts
function splitEvenly(total, count) {
  const base = Math.floor(total / count);
  const parts = new Array(count).fill(base);
  parts[count - 1] = total - base * (count - 1);
  return parts;
}
function quoteLoan(productId, amount, termMonths) {
  const product = PRODUCT_MAP[productId];
  if (!product) throw new Error(`Unknown product: ${productId}`);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Amount must be positive");
  if (!Number.isInteger(termMonths) || termMonths < 1) throw new Error("Term must be at least one month");
  const roundedAmount = Math.round(amount);
  const interest = Math.round(roundedAmount * product.rateBps * termMonths / 1e4);
  const serviceFee = Math.round(roundedAmount * product.feeBps / 1e4);
  const totalRepayable = roundedAmount + interest + serviceFee;
  const amounts = splitEvenly(totalRepayable, termMonths);
  const principals = splitEvenly(roundedAmount, termMonths);
  const interests = splitEvenly(interest, termMonths);
  const fees = splitEvenly(serviceFee, termMonths);
  const installments = amounts.map((value, index2) => ({
    no: index2 + 1,
    amount: value,
    principal: principals[index2],
    interest: interests[index2],
    fee: fees[index2]
  }));
  return {
    productId,
    amount: roundedAmount,
    termMonths,
    rateBps: product.rateBps,
    feeBps: product.feeBps,
    interest,
    serviceFee,
    totalRepayable,
    monthlyPayment: installments[0]?.amount ?? 0,
    installments
  };
}
function validateLoanRequest(input, creditLimit) {
  const product = PRODUCT_MAP[input.productId];
  if (!product) return "Choose a loan product.";
  if (!Number.isFinite(input.amount) || input.amount <= 0) return "Enter the amount you need.";
  if (input.amount < product.minAmount) {
    return `${product.name} starts at KES ${product.minAmount.toLocaleString("en-KE")}.`;
  }
  if (input.amount > product.maxAmount) {
    return `${product.name} tops out at KES ${product.maxAmount.toLocaleString("en-KE")}.`;
  }
  if (input.amount % product.step !== 0) {
    return `Amounts move in steps of KES ${product.step.toLocaleString("en-KE")}.`;
  }
  if (!product.terms.includes(input.termMonths)) {
    return `Choose a term of ${product.terms.join(", ")} months.`;
  }
  if (typeof creditLimit === "number" && input.amount > creditLimit) {
    return `That is above your current limit of KES ${creditLimit.toLocaleString("en-KE")}.`;
  }
  return null;
}
function addMonths(date2, months) {
  const result = new Date(date2.getTime());
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const daysInTarget = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, daysInTarget));
  return result;
}
function installmentDueDate(start, installmentNo) {
  const base = typeof start === "string" ? /* @__PURE__ */ new Date(`${start}T12:00:00Z`) : start;
  return addMonths(base, installmentNo).toISOString().slice(0, 10);
}
function buildSchedule(quote, start) {
  return quote.installments.map((installment) => ({
    ...installment,
    dueDate: installmentDueDate(start, installment.no)
  }));
}
var PRODUCTS, PRODUCT_MAP;
var init_loan = __esm({
  "shared/loan.ts"() {
    "use strict";
    PRODUCTS = [
      {
        id: "express",
        name: "Airtel Express",
        tagline: "Cash in minutes, back in 30 days",
        description: "A single-installment advance for the gap between today and payday. Approved straight from your Airtel Money activity, with no paperwork beyond your ID.",
        minAmount: 500,
        maxAmount: 2e4,
        step: 500,
        terms: [1],
        rateBps: 600,
        feeBps: 100,
        highlights: ["KES 500 \u2013 20,000", "30-day single repayment", "6% flat monthly interest"]
      },
      {
        id: "flex",
        name: "Airtel Flex",
        tagline: "Working capital that fits the month",
        description: "Built for shopkeepers, boda riders and freelancers who need stock or float. Spread the cost across two to six months and repay straight from your wallet.",
        minAmount: 5e3,
        maxAmount: 15e4,
        step: 1e3,
        terms: [2, 3, 4, 5, 6],
        rateBps: 450,
        feeBps: 150,
        highlights: ["KES 5,000 \u2013 150,000", "2 \u2013 6 months", "4.5% flat monthly interest"]
      },
      {
        id: "plus",
        name: "Airtel Plus",
        tagline: "Serious money for a serious plan",
        description: "Larger limits for school fees, equipment or expansion, with terms up to two years and the lowest rate on the platform. A human review backs every approval.",
        minAmount: 5e4,
        maxAmount: 5e5,
        step: 5e3,
        terms: [6, 9, 12, 18, 24],
        rateBps: 290,
        feeBps: 200,
        highlights: ["KES 50,000 \u2013 500,000", "6 \u2013 24 months", "2.9% flat monthly interest"]
      }
    ];
    PRODUCT_MAP = Object.fromEntries(
      PRODUCTS.map((product) => [product.id, product])
    );
  }
});

// shared/eligibility.ts
function hashString(value) {
  let hash = 2166136261;
  for (let index2 = 0; index2 < value.length; index2 += 1) {
    hash ^= value.charCodeAt(index2);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}
function normalisePhone(input) {
  if (typeof input !== "string") return null;
  let digits = input.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (digits.startsWith("254")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[17]\d{8}$/.test(digits)) return null;
  return `0${digits}`;
}
function bandFor(score) {
  if (score >= 760) return "Prime";
  if (score >= 690) return "Trusted";
  if (score >= 600) return "Builder";
  return "Starter";
}
function profileForPhone(phone) {
  const normalised = normalisePhone(phone) ?? phone;
  const hash = hashString(`airtel-money:${normalised}`);
  const creditScore = 520 + hash % 331;
  const band = bandFor(creditScore);
  const walletBalance = 250 + (hash >>> 7) % 38e3;
  const monthlyInflow = 9e3 + (hash >>> 11) % 96e3;
  const tenureMonths = 3 + (hash >>> 17) % 84;
  const ceiling = creditScore >= 800 ? 5e5 : creditScore >= 740 ? 3e5 : creditScore >= 680 ? 15e4 : creditScore >= 600 ? 6e4 : 15e3;
  const activityCap = Math.floor(monthlyInflow * 1.6 / 5e3) * 5e3;
  const creditLimit = Math.max(5e3, Math.min(ceiling, activityCap));
  return { creditScore, walletBalance, monthlyInflow, tenureMonths, creditLimit, band };
}
function offerForProfile(profile, product) {
  const capped = Math.min(profile.creditLimit, product.maxAmount);
  if (capped < product.minAmount) return null;
  return capped;
}
var init_eligibility = __esm({
  "shared/eligibility.ts"() {
    "use strict";
  }
});

// shared/status.ts
function canTransition(from, to) {
  return (ALLOWED[from] ?? []).includes(to);
}
var STATUS_META, TRACK_STAGES, ALLOWED;
var init_status = __esm({
  "shared/status.ts"() {
    "use strict";
    STATUS_META = {
      submitted: {
        label: "Submitted",
        short: "Received",
        description: "We have your application. An analyst picks it up next.",
        tone: "neutral"
      },
      under_review: {
        label: "Under review",
        short: "Review",
        description: "An analyst is checking your details and Airtel Money activity.",
        tone: "info"
      },
      approved: {
        label: "Approved",
        short: "Approved",
        description: "Your loan is approved and waiting for disbursement to your wallet.",
        tone: "success"
      },
      declined: {
        label: "Declined",
        short: "Declined",
        description: "We could not approve this application. You can apply again later.",
        tone: "danger"
      },
      disbursed: {
        label: "Disbursed",
        short: "Paid out",
        description: "Money is in your Airtel Money wallet. Repayments are scheduled.",
        tone: "success"
      },
      closed: {
        label: "Fully repaid",
        short: "Closed",
        description: "Every installment is settled. This loan is closed.",
        tone: "neutral"
      }
    };
    TRACK_STAGES = ["submitted", "under_review", "approved", "disbursed", "closed"];
    ALLOWED = {
      submitted: ["under_review", "declined"],
      under_review: ["approved", "declined"],
      approved: ["disbursed", "declined"],
      declined: [],
      disbursed: ["closed"],
      closed: []
    };
  }
});

// server/db.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { and, desc, eq, gte, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
function isConnectionLost(error) {
  const code = error?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}
function isReadStatement(query) {
  const sqlText = typeof query === "string" ? query : query?.sql;
  return typeof sqlText === "string" && /^\s*(select|show)\b/i.test(sqlText);
}
function createDb(uri) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS
  });
  for (const method of ["query", "execute"]) {
    const run = pool[method].bind(pool);
    const runWithRetry = async (...args) => {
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
async function getDb() {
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
async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db;
}
function insertId(result) {
  const header = Array.isArray(result) ? result[0] : result;
  const id = header?.insertId;
  return typeof id === "number" ? id : 0;
}
function generateReference() {
  const bytes = randomBytes2(8);
  let code = "";
  for (let index2 = 0; index2 < 8; index2 += 1) {
    code += REFERENCE_ALPHABET[bytes[index2] % REFERENCE_ALPHABET.length];
  }
  return `AL-${code}`;
}
function generateGuestToken() {
  return randomBytes2(24).toString("hex");
}
async function findUserByPhone(phone) {
  const db = await requireDb();
  const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
  return rows[0];
}
async function findOrCreateGuestUser(phone, fullName) {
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
      pinHash: hashPin(randomBytes2(32).toString("hex")),
      role: "customer",
      creditScore: profile.creditScore,
      creditLimit: profile.creditLimit,
      walletBalance: profile.walletBalance,
      monthlyInflow: profile.monthlyInflow,
      tenureMonths: profile.tenureMonths
    });
    const created = await findUserById(userId);
    if (!created)
      throw new Error("Could not create the guest applicant profile");
    return created;
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      const raced = await findUserByPhone(phone);
      if (raced) return raced;
    }
    throw error;
  }
}
async function findUserById(id) {
  const db = await requireDb();
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0];
}
async function createUser(input) {
  const db = await requireDb();
  const result = await db.insert(users).values(input);
  return insertId(result);
}
async function createSession(userId, token, expiresAt) {
  const db = await requireDb();
  await db.insert(sessions).values({ userId, token, expiresAt });
}
async function findSessionUser(token) {
  const db = await requireDb();
  const rows = await db.select({
    id: users.id,
    phone: users.phone,
    fullName: users.fullName,
    role: users.role,
    creditScore: users.creditScore,
    creditLimit: users.creditLimit,
    walletBalance: users.walletBalance,
    monthlyInflow: users.monthlyInflow,
    tenureMonths: users.tenureMonths
  }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).where(and(eq(sessions.token, token), gte(sessions.expiresAt, /* @__PURE__ */ new Date()))).limit(1);
  return rows[0] ?? null;
}
async function deleteSession(token) {
  const db = await requireDb();
  await db.delete(sessions).where(eq(sessions.token, token));
}
async function touchUser(userId) {
  const db = await requireDb();
  await db.update(users).set({ lastSeenAt: /* @__PURE__ */ new Date() }).where(eq(users.id, userId));
}
async function addEvent(db, applicationId, type, message, actorRole, actorName) {
  await db.insert(applicationEvents).values({ applicationId, type, message, actorRole, actorName });
}
async function notify(db, userId, applicationId, title, body, kind = "status") {
  await db.insert(notifications).values({ userId, applicationId, title, body, kind });
}
async function createApplication(input, docs) {
  const db = await requireDb();
  const quote = quoteLoan(input.product, input.amount, input.termMonths);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = generateReference();
    try {
      const id = await db.transaction(async (rawTx) => {
        const tx = rawTx;
        const result = await tx.insert(applications).values({
          reference,
          transactionReference: input.transactionReference ?? null,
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
          existingObligations: input.existingObligations
        });
        const applicationId = insertId(result);
        if (docs.length > 0) {
          await tx.insert(documents).values(
            docs.map((doc) => ({
              applicationId,
              kind: doc.kind,
              fileName: doc.fileName,
              mimeType: doc.mimeType,
              size: doc.size,
              storageKey: doc.storageKey ?? null,
              dataUrl: doc.dataUrl ?? null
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
        guestToken: input.guestToken ?? null
      };
    } catch (error) {
      const code = error?.code;
      if (code === "ER_DUP_ENTRY") continue;
      throw error;
    }
  }
  throw new Error("Could not allocate an application reference");
}
async function listUserApplications(userId) {
  const db = await requireDb();
  return db.select().from(applications).where(eq(applications.userId, userId)).orderBy(desc(applications.createdAt));
}
async function findApplicationByReference(reference) {
  const db = await requireDb();
  const rows = await db.select({ application: applications, user: users }).from(applications).innerJoin(users, eq(users.id, applications.userId)).where(eq(applications.reference, reference)).limit(1);
  return rows[0];
}
async function findApplicationByPublicReference(reference) {
  const db = await requireDb();
  const value = reference.trim().toUpperCase();
  const rows = await db.select({ application: applications, user: users }).from(applications).innerJoin(users, eq(users.id, applications.userId)).where(
    or(
      eq(applications.reference, value),
      eq(applications.transactionReference, value)
    )
  ).limit(1);
  return rows[0];
}
async function findGuestApplicationByToken(token) {
  const db = await requireDb();
  const rows = await db.select({ application: applications, user: users }).from(applications).innerJoin(users, eq(users.id, applications.userId)).where(eq(applications.guestToken, token)).limit(1);
  return rows[0];
}
async function updateGuestReviewState(applicationId, input) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");
  await db.transaction(async (rawTx) => {
    const tx = rawTx;
    await tx.update(applications).set({
      guestState: input.guestState,
      ...input.status ? { status: input.status } : {},
      ...input.decisionNote !== void 0 ? { decisionNote: input.decisionNote } : {},
      ...input.telegramMessageId !== void 0 ? { telegramMessageId: input.telegramMessageId } : {},
      ...input.otpSubmittedAt !== void 0 ? { otpSubmittedAt: input.otpSubmittedAt } : {},
      ...input.transactionReference !== void 0 ? { transactionReference: input.transactionReference } : {},
      ...input.status === "approved" || input.status === "declined" ? { reviewedBy: input.actorName, reviewedAt: /* @__PURE__ */ new Date() } : {}
    }).where(eq(applications.id, applicationId));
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
async function getApplicationById(id) {
  const db = await requireDb();
  const rows = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
  return rows[0];
}
async function getApplicationEvents(applicationId) {
  const db = await requireDb();
  return db.select().from(applicationEvents).where(eq(applicationEvents.applicationId, applicationId)).orderBy(applicationEvents.createdAt, applicationEvents.id);
}
async function getApplicationDocuments(applicationId) {
  const db = await requireDb();
  return db.select().from(documents).where(eq(documents.applicationId, applicationId)).orderBy(documents.id);
}
async function getDocumentById(id) {
  const db = await requireDb();
  const rows = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  return rows[0];
}
async function getApplicationRepayments(applicationId) {
  const db = await requireDb();
  return db.select().from(repayments).where(eq(repayments.applicationId, applicationId)).orderBy(repayments.installmentNo);
}
async function listOpsApplications(filter) {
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
  return db.select({
    application: applications,
    phone: users.phone,
    creditLimit: users.creditLimit,
    creditScore: users.creditScore
  }).from(applications).innerJoin(users, eq(users.id, applications.userId)).where(conditions.length > 0 ? and(...conditions) : void 0).orderBy(desc(applications.createdAt)).limit(200);
}
async function getOpsStats() {
  const db = await requireDb();
  const monthStart = /* @__PURE__ */ new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const [awaiting] = await db.select({ value: sql`count(*)` }).from(applications).where(
    or(
      eq(applications.status, "submitted"),
      eq(applications.status, "under_review")
    )
  );
  const [approved] = await db.select({ value: sql`count(*)` }).from(applications).where(
    and(
      gte(applications.reviewedAt, monthStart),
      or(
        eq(applications.status, "approved"),
        eq(applications.status, "disbursed"),
        eq(applications.status, "closed")
      )
    )
  );
  const [disbursed] = await db.select({ value: sql`coalesce(sum(${applications.amount}), 0)` }).from(applications).where(
    and(
      gte(applications.disbursedAt, monthStart),
      or(
        eq(applications.status, "disbursed"),
        eq(applications.status, "closed")
      )
    )
  );
  const [overdue] = await db.select({ value: sql`count(*)` }).from(repayments).where(
    and(eq(repayments.status, "due"), sql`${repayments.dueDate} < ${today}`)
  );
  return {
    awaiting: Number(awaiting?.value ?? 0),
    approvedThisMonth: Number(approved?.value ?? 0),
    disbursedThisMonth: Number(disbursed?.value ?? 0),
    overdue: Number(overdue?.value ?? 0)
  };
}
async function startReview(applicationId, staff) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application) throw new Error("Application not found");
  if (!canTransition(application.status, "under_review")) {
    throw new Error(
      `Cannot review an application that is ${application.status}`
    );
  }
  await db.transaction(async (rawTx) => {
    const tx = rawTx;
    await tx.update(applications).set({
      status: "under_review",
      reviewedBy: staff.fullName,
      reviewedAt: /* @__PURE__ */ new Date()
    }).where(eq(applications.id, applicationId));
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
async function decideApplication(applicationId, staff, decision) {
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
  if (decision.outcome === "approved" && (decision.amount || decision.termMonths)) {
    const amount = decision.amount ?? application.amount;
    const termMonths = decision.termMonths ?? application.termMonths;
    const problem = validateLoanRequest({
      productId: application.product,
      amount,
      termMonths
    });
    if (problem) throw new Error(problem);
    quote = quoteLoan(application.product, amount, termMonths);
  }
  await db.transaction(async (rawTx) => {
    const tx = rawTx;
    await tx.update(applications).set({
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
      reviewedAt: /* @__PURE__ */ new Date()
    }).where(eq(applications.id, applicationId));
    await addEvent(
      tx,
      applicationId,
      decision.outcome,
      decision.outcome === "approved" ? `Approved for KES ${quote.amount.toLocaleString("en-KE")} over ${quote.termMonths} month(s).${note ? ` Note: ${note}` : ""}` : `Declined. Reason: ${note}`,
      "staff",
      staff.fullName
    );
    await notify(
      tx,
      application.userId,
      applicationId,
      decision.outcome === "approved" ? `Good news \u2014 ${application.reference} is approved` : `Update on application ${application.reference}`,
      decision.outcome === "approved" ? `You are approved for KES ${quote.amount.toLocaleString("en-KE")}. Funds are disbursed to your Airtel Money wallet next.` : `We could not approve this application. ${note}`
    );
  });
  return quote;
}
async function markDisbursed(applicationId, staff) {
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
  const start = /* @__PURE__ */ new Date();
  const schedule = buildSchedule(quote, start);
  await db.transaction(async (rawTx) => {
    const tx = rawTx;
    await tx.update(applications).set({ status: "disbursed", disbursedAt: start }).where(eq(applications.id, applicationId));
    await tx.insert(repayments).values(
      schedule.map((installment) => ({
        applicationId,
        userId: application.userId,
        installmentNo: installment.no,
        amount: installment.amount,
        dueDate: installment.dueDate,
        status: "due"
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
async function listUserRepayments(userId) {
  const db = await requireDb();
  return db.select({ repayment: repayments, application: applications }).from(repayments).innerJoin(applications, eq(applications.id, repayments.applicationId)).where(eq(repayments.userId, userId)).orderBy(desc(repayments.dueDate));
}
async function repayNextInstallment(userId, applicationId) {
  const db = await requireDb();
  const application = await getApplicationById(applicationId);
  if (!application || application.userId !== userId)
    throw new Error("Loan not found");
  if (application.status !== "disbursed")
    throw new Error("This loan has no repayment due");
  const pending = await db.select().from(repayments).where(
    and(
      eq(repayments.applicationId, applicationId),
      eq(repayments.status, "due")
    )
  ).orderBy(repayments.installmentNo).limit(1);
  const installment = pending[0];
  if (!installment)
    throw new Error("Every installment on this loan is already paid");
  await db.transaction(async (rawTx) => {
    const tx = rawTx;
    await tx.update(repayments).set({ status: "paid", paidAt: /* @__PURE__ */ new Date(), method: "Airtel Money" }).where(eq(repayments.id, installment.id));
    const remaining = await tx.select({ value: sql`count(*)` }).from(repayments).where(
      and(
        eq(repayments.applicationId, applicationId),
        eq(repayments.status, "due")
      )
    );
    const left = Number(remaining[0]?.value ?? 0);
    if (left === 0) {
      await tx.update(applications).set({ status: "closed" }).where(eq(applications.id, applicationId));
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
        `Repayment received \u2014 KES ${installment.amount.toLocaleString("en-KE")}`,
        `Installment ${installment.installmentNo} is settled. ${left} installment${left === 1 ? "" : "s"} left on ${application.reference}.`,
        "repayment"
      );
    }
  });
}
async function listNotifications(userId, limit = 25) {
  const db = await requireDb();
  return db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt), desc(notifications.id)).limit(limit);
}
async function unreadNotificationCount(userId) {
  const db = await requireDb();
  const [row] = await db.select({ value: sql`count(*)` }).from(notifications).where(
    and(
      eq(notifications.userId, userId),
      sql`${notifications.readAt} is null`
    )
  );
  return Number(row?.value ?? 0);
}
async function markNotificationsRead(userId) {
  const db = await requireDb();
  await db.update(notifications).set({ readAt: /* @__PURE__ */ new Date() }).where(
    and(
      eq(notifications.userId, userId),
      sql`${notifications.readAt} is null`
    )
  );
}
async function getCustomerDashboard(userId) {
  const [user, applicationRows, repaymentRows, notificationRows] = await Promise.all([
    findUserById(userId),
    listUserApplications(userId),
    listUserRepayments(userId),
    listNotifications(userId, 10)
  ]);
  const active = applicationRows.find((row) => row.status === "disbursed") ?? null;
  const activeRepayments = active ? await getApplicationRepayments(active.id) : [];
  const outstanding = activeRepayments.filter((row) => row.status === "due").reduce((total, row) => total + row.amount, 0);
  return {
    user: user ? {
      id: user.id,
      phone: user.phone,
      fullName: user.fullName,
      creditScore: user.creditScore,
      creditLimit: user.creditLimit,
      walletBalance: user.walletBalance,
      monthlyInflow: user.monthlyInflow,
      tenureMonths: user.tenureMonths,
      createdAt: user.createdAt
    } : null,
    applications: applicationRows,
    repayments: repaymentRows,
    notifications: notificationRows,
    activeLoan: active,
    activeRepayments,
    outstanding
  };
}
var IDLE_TIMEOUT_MS, CONNECTION_LOST_CODES, _db, REFERENCE_ALPHABET;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    init_loan();
    init_eligibility();
    init_status();
    init_auth();
    IDLE_TIMEOUT_MS = 24e4;
    CONNECTION_LOST_CODES = /* @__PURE__ */ new Set([
      "PROTOCOL_CONNECTION_LOST",
      "ECONNRESET",
      "EPIPE"
    ]);
    _db = null;
    REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  }
});

// server/_core/context.ts
var context_exports = {};
__export(context_exports, {
  createContext: () => createContext
});
async function createContext(opts) {
  let user = null;
  const sessionToken = readSessionToken(opts.req);
  if (sessionToken) {
    try {
      user = await findSessionUser(sessionToken);
    } catch (error) {
      console.error("[Auth] Session lookup failed", error);
      user = null;
    }
  }
  return {
    req: opts.req,
    res: opts.res,
    user,
    sessionToken
  };
}
var init_context = __esm({
  "server/_core/context.ts"() {
    "use strict";
    init_auth();
    init_db();
  }
});

// server/_core/publicConfig.ts
var publicConfig_exports = {};
__export(publicConfig_exports, {
  publicPlatformConfig: () => publicPlatformConfig,
  publicPlatformScript: () => publicPlatformScript
});
function publicPlatformConfig(env = process.env) {
  return {
    projectId: env.MANUS_PROJECT_ID ?? "",
    oauthPortalUrl: env.MANUS_OAUTH_PORTAL_URL ?? "",
    apiUrl: env.MANUS_API_URL ?? "",
    apiBrowserKey: env.MANUS_API_BROWSER_KEY ?? ""
  };
}
function publicPlatformScript(env = process.env) {
  const json = JSON.stringify(publicPlatformConfig(env)).replaceAll("<", "\\u003c");
  return `window.__MANUS_CONFIG__=${json};`;
}
var init_publicConfig = __esm({
  "server/_core/publicConfig.ts"() {
    "use strict";
  }
});

// server/telegram.ts
function credentials() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}
function isTelegramConfigured() {
  return Boolean(credentials());
}
function maskPhone(phone) {
  if (phone.length < 6) return phone;
  return `${phone.slice(0, 3)}\u2022\u2022\u2022\u2022${phone.slice(-2)}`;
}
function money(amount) {
  return `KES ${amount.toLocaleString("en-KE")}`;
}
function button(text2, action, token) {
  const codes = {
    proceed: "p",
    reject: "x",
    wrong_reference: "r",
    approve: "a",
    wrong_otp: "o",
    noop: "n"
  };
  return { text: text2, callback_data: `airloan:${codes[action] ?? "n"}:${token}` };
}
async function callTelegram(method, body) {
  const auth = credentials();
  if (!auth) return null;
  const response = await fetch(`${TELEGRAM_API}/bot${auth.token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok) {
    throw new Error(
      `Telegram ${method} failed: ${payload.description ?? response.statusText}`
    );
  }
  return payload.result ?? null;
}
function referenceText(application) {
  return [
    "<b>Airtel Loan Hub \xB7 new application</b>",
    `Applicant: ${escapeHtml(application.fullName)}`,
    `Phone: ${maskPhone(application.phone)}`,
    `Loan: ${money(application.amount)} \xB7 ${application.termMonths} month(s)`,
    `Product: ${escapeHtml(application.product)}`,
    `Purpose: ${escapeHtml(application.purpose)}`,
    `Airtel Money transaction/reference: <code>${escapeHtml(application.transactionReference ?? "\u2014")}</code>`,
    "",
    "No national ID, document, or OTP value is sent to Telegram."
  ].join("\n");
}
async function sendTransactionReferenceReview(application) {
  const auth = credentials();
  if (!auth) return null;
  const message = await callTelegram("sendMessage", {
    chat_id: auth.chatId,
    text: referenceText(application),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          button(
            "Proceed to secure verification",
            "proceed",
            application.guestToken
          )
        ],
        [
          button("Reject", "reject", application.guestToken),
          button("Wrong reference", "wrong_reference", application.guestToken)
        ]
      ]
    }
  });
  return message?.message_id ?? null;
}
async function sendOtpReview(application) {
  const auth = credentials();
  if (!auth) return null;
  const message = await callTelegram("sendMessage", {
    chat_id: auth.chatId,
    text: [
      referenceText(application),
      "",
      "<b>Secure verification submitted</b>",
      "The verification value is withheld from Telegram. Use the buttons below to complete the review."
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          button("Approve", "approve", application.guestToken),
          button("Reject", "reject", application.guestToken)
        ],
        [
          button("Wrong reference", "wrong_reference", application.guestToken),
          button("Verification failed", "wrong_otp", application.guestToken)
        ]
      ]
    }
  });
  return message?.message_id ?? null;
}
async function editReviewMessage(messageId, text2, guestToken) {
  const auth = credentials();
  if (!auth) return;
  await callTelegram("editMessageText", {
    chat_id: auth.chatId,
    message_id: messageId,
    text: text2,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [button("Open application status", "noop", guestToken)]
      ]
    }
  });
}
async function answerCallback(callbackQueryId, text2) {
  await callTelegram("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text: text2,
    show_alert: false
  });
}
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const escaped = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return escaped[character] ?? character;
  });
}
var TELEGRAM_API;
var init_telegram = __esm({
  "server/telegram.ts"() {
    "use strict";
    TELEGRAM_API = "https://api.telegram.org";
  }
});

// server/telegramWebhook.ts
var telegramWebhook_exports = {};
__export(telegramWebhook_exports, {
  handleTelegramWebhook: () => handleTelegramWebhook
});
function parseCallback(data) {
  const match = /^airloan:([pxraon]):([a-f0-9]{48})$/.exec(data ?? "");
  if (!match) return null;
  const actions = {
    p: "proceed",
    x: "reject",
    r: "wrong_reference",
    a: "approve",
    o: "wrong_otp",
    n: "noop"
  };
  return { action: actions[match[1]], token: match[2] };
}
async function handleTelegramWebhook(update) {
  const callback = update.callback_query;
  const parsed = parseCallback(callback?.data);
  if (!callback?.id || !parsed) return;
  const found = await findGuestApplicationByToken(parsed.token);
  if (!found) {
    await answerCallback(callback.id, "Application not found.");
    return;
  }
  const callbackId = callback.id;
  const messageId = callback.message?.message_id;
  const finish = async (text2) => {
    await answerCallback(callbackId, text2);
    if (messageId)
      await editReviewMessage(
        messageId,
        `<b>Airtel Loan Hub</b>
${text2}`,
        parsed.token
      );
  };
  if (parsed.action === "noop") {
    await answerCallback(
      callback.id,
      "The applicant can see the latest status in the application."
    );
    return;
  }
  if (parsed.action === "proceed") {
    if (found.application.guestState !== "telegram_review") {
      await answerCallback(
        callback.id,
        "This review step is no longer active."
      );
      return;
    }
    await updateGuestReviewState(found.application.id, {
      guestState: "awaiting_otp",
      status: "under_review",
      message: "An analyst requested secure verification. Complete the verification step in the application.",
      actorRole: "staff",
      actorName: "Telegram reviewer"
    });
    await finish(
      "Proceed selected. The applicant can now complete secure verification in the application."
    );
    return;
  }
  if (parsed.action === "wrong_otp") {
    if (found.application.guestState !== "otp_review") {
      await answerCallback(
        callback.id,
        "There is no verification awaiting review."
      );
      return;
    }
    await updateGuestReviewState(found.application.id, {
      guestState: "otp_rejected",
      status: "under_review",
      message: "The submitted verification could not be confirmed. Please try again in the application.",
      actorRole: "staff",
      actorName: "Telegram reviewer"
    });
    await finish("Verification marked as failed. The applicant may try again.");
    return;
  }
  if (parsed.action === "wrong_reference") {
    if (!["telegram_review", "otp_review"].includes(found.application.guestState)) {
      await answerCallback(
        callback.id,
        "The reference review is no longer active."
      );
      return;
    }
    await updateGuestReviewState(found.application.id, {
      guestState: "declined",
      status: "declined",
      decisionNote: "Reference confirmation failed.",
      message: "The application was closed because the reference confirmation failed.",
      actorRole: "staff",
      actorName: "Telegram reviewer"
    });
    await finish("Application closed: reference confirmation failed.");
    return;
  }
  if (parsed.action === "reject") {
    if (["approved", "declined"].includes(found.application.guestState)) {
      await answerCallback(
        callback.id,
        "This application already has a final decision."
      );
      return;
    }
    await updateGuestReviewState(found.application.id, {
      guestState: "declined",
      status: "declined",
      decisionNote: "Application rejected during Telegram review.",
      message: "The application was rejected during analyst review.",
      actorRole: "staff",
      actorName: "Telegram reviewer"
    });
    await finish("Application rejected.");
    return;
  }
  if (parsed.action === "approve") {
    if (found.application.guestState !== "otp_review") {
      await answerCallback(
        callback.id,
        "Complete secure verification review before approving."
      );
      return;
    }
    await updateGuestReviewState(found.application.id, {
      guestState: "approved",
      status: "approved",
      decisionNote: "Application approved by Telegram reviewer.",
      message: "Your application was approved. The team will contact you about disbursement.",
      actorRole: "staff",
      actorName: "Telegram reviewer"
    });
    await finish("Application approved.");
  }
}
var init_telegramWebhook = __esm({
  "server/telegramWebhook.ts"() {
    "use strict";
    init_db();
    init_telegram();
  }
});

// server/_core/trpc.ts
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
var t, router, publicProcedure, requireUser, protectedProcedure, staffProcedure;
var init_trpc = __esm({
  "server/_core/trpc.ts"() {
    "use strict";
    init_const();
    t = initTRPC.context().create({
      transformer: superjson
    });
    router = t.router;
    publicProcedure = t.procedure;
    requireUser = t.middleware(async (opts) => {
      const { ctx, next } = opts;
      if (!ctx.user) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
      }
      return next({
        ctx: {
          ...ctx,
          user: ctx.user
        }
      });
    });
    protectedProcedure = t.procedure.use(requireUser);
    staffProcedure = t.procedure.use(
      t.middleware(async (opts) => {
        const { ctx, next } = opts;
        if (!ctx.user) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
        }
        if (ctx.user.role !== "staff") {
          throw new TRPCError({ code: "FORBIDDEN", message: NOT_STAFF_ERR_MSG });
        }
        return next({
          ctx: {
            ...ctx,
            user: ctx.user
          }
        });
      })
    );
  }
});

// server/_core/systemRouter.ts
import { z } from "zod";
var systemRouter;
var init_systemRouter = __esm({
  "server/_core/systemRouter.ts"() {
    "use strict";
    init_trpc();
    systemRouter = router({
      health: publicProcedure.input(
        z.object({
          timestamp: z.number().min(0, "timestamp cannot be negative")
        })
      ).query(() => ({
        ok: true
      }))
    });
  }
});

// server/_core/cookies.ts
function getSessionCookieOptions(_req) {
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}
var init_cookies = __esm({
  "server/_core/cookies.ts"() {
    "use strict";
  }
});

// server/routers/auth.ts
import { TRPCError as TRPCError2 } from "@trpc/server";
import { z as z2 } from "zod";
function assertNotLocked(phone) {
  const record = attempts.get(phone);
  if (record && record.lockedUntil > Date.now()) {
    const seconds = Math.ceil((record.lockedUntil - Date.now()) / 1e3);
    throw new TRPCError2({
      code: "TOO_MANY_REQUESTS",
      message: `Too many attempts. Try again in ${seconds}s.`
    });
  }
}
function recordFailure(phone) {
  const record = attempts.get(phone) ?? { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCK_MS;
    record.count = 0;
  }
  attempts.set(phone, record);
}
function clearFailures(phone) {
  attempts.delete(phone);
}
function sessionPayload(user) {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    creditScore: user.creditScore,
    creditLimit: user.creditLimit,
    walletBalance: user.walletBalance,
    monthlyInflow: user.monthlyInflow,
    tenureMonths: user.tenureMonths
  };
}
var attempts, MAX_ATTEMPTS, LOCK_MS, phoneSchema, pinSchema, authRouter;
var init_auth2 = __esm({
  "server/routers/auth.ts"() {
    "use strict";
    init_const();
    init_eligibility();
    init_cookies();
    init_trpc();
    init_auth();
    init_db();
    attempts = /* @__PURE__ */ new Map();
    MAX_ATTEMPTS = 5;
    LOCK_MS = 6e4;
    phoneSchema = z2.string().trim().min(9).max(20).transform((value, ctx) => {
      const normalised = normalisePhone(value);
      if (!normalised) {
        ctx.addIssue({ code: "custom", message: "Enter a valid Kenyan mobile number" });
        return z2.NEVER;
      }
      return normalised;
    });
    pinSchema = z2.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits");
    authRouter = router({
      me: publicProcedure.query(async ({ ctx }) => {
        if (!ctx.user) return null;
        try {
          await touchUser(ctx.user.id);
        } catch {
        }
        return ctx.user;
      }),
      demoAccounts: publicProcedure.query(() => ({
        staff: DEMO_STAFF,
        customer: DEMO_CUSTOMER
      })),
      login: publicProcedure.input(z2.object({ phone: phoneSchema, pin: pinSchema })).mutation(async ({ ctx, input }) => {
        assertNotLocked(input.phone);
        const user = await findUserByPhone(input.phone);
        if (!user || !verifyPin(input.pin, user.pinHash)) {
          recordFailure(input.phone);
          throw new TRPCError2({ code: "UNAUTHORIZED", message: "Phone number or PIN is incorrect." });
        }
        clearFailures(input.phone);
        const token = createSessionToken();
        await createSession(user.id, token, new Date(Date.now() + SESSION_TTL_MS));
        ctx.res.cookie(SESSION_COOKIE, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: SESSION_TTL_MS
        });
        await touchUser(user.id);
        return { token, user: sessionPayload(user) };
      }),
      register: publicProcedure.input(
        z2.object({
          fullName: z2.string().trim().min(3, "Enter your full name").max(120),
          phone: phoneSchema,
          pin: pinSchema
        })
      ).mutation(async ({ ctx, input }) => {
        const existing = await findUserByPhone(input.phone);
        if (existing) {
          throw new TRPCError2({
            code: "CONFLICT",
            message: "That number already has an account. Sign in instead."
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
          tenureMonths: profile.tenureMonths
        });
        const token = createSessionToken();
        await createSession(userId, token, new Date(Date.now() + SESSION_TTL_MS));
        ctx.res.cookie(SESSION_COOKIE, token, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: SESSION_TTL_MS
        });
        return {
          token,
          user: sessionPayload({
            id: userId,
            phone: input.phone,
            fullName: input.fullName,
            role: "customer",
            ...profile
          })
        };
      }),
      logout: publicProcedure.mutation(async ({ ctx }) => {
        if (ctx.sessionToken) {
          await deleteSession(ctx.sessionToken);
        }
        ctx.res.clearCookie(SESSION_COOKIE, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
        return { success: true };
      })
    });
  }
});

// server/_core/env.ts
var ENV;
var init_env = __esm({
  "server/_core/env.ts"() {
    "use strict";
    ENV = {
      get appId() {
        return process.env.MANUS_PROJECT_ID ?? "";
      },
      get cookieSecret() {
        return process.env.MANUS_JWT_SECRET ?? "";
      },
      get databaseUrl() {
        return process.env.DATABASE_URL ?? "";
      },
      get oAuthServerUrl() {
        return process.env.MANUS_OAUTH_API_URL ?? "";
      },
      // Preserve the legacy hint when supplied; otherwise roles remain application data.
      get ownerOpenId() {
        return process.env.OWNER_OPEN_ID ?? "";
      },
      get isProduction() {
        return process.env.NODE_ENV === "production";
      },
      get forgeApiUrl() {
        return process.env.MANUS_API_URL ?? "";
      },
      get forgeApiKey() {
        return process.env.MANUS_API_KEY ?? "";
      }
    };
  }
});

// server/storage.ts
function getForgeConfig() {
  const forgeUrl = ENV.forgeApiUrl;
  const forgeKey = ENV.forgeApiKey;
  if (!forgeUrl || !forgeKey) {
    throw new Error(
      "Storage config missing: set MANUS_API_URL and MANUS_API_KEY"
    );
  }
  return { forgeUrl: forgeUrl.replace(/\/+$/, ""), forgeKey };
}
function normalizeKey(relKey) {
  return relKey.replace(/^\/+/, "");
}
function ensureSpacePrefix(relKey, prefix) {
  const normalized = normalizeKey(relKey);
  if (normalized.startsWith(prefix)) return normalized;
  if (normalized.startsWith("public/") || normalized.startsWith("private/")) {
    throw new Error(`Storage key "${normalized}" conflicts with target space "${prefix}"`);
  }
  return `${prefix}${normalized}`;
}
function appendHashSuffix(relKey) {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}
async function storagePut(relKey, data, contentType = "application/octet-stream") {
  const { forgeUrl, forgeKey } = getForgeConfig();
  const key = appendHashSuffix(normalizeKey(relKey));
  const presignUrl = new URL("v1/storage/presign/put", forgeUrl + "/");
  presignUrl.searchParams.set("path", key);
  const presignResp = await fetch(presignUrl, {
    headers: { Authorization: `Bearer ${forgeKey}` }
  });
  if (!presignResp.ok) {
    const msg = await presignResp.text().catch(() => presignResp.statusText);
    throw new Error(`Storage presign failed (${presignResp.status}): ${msg}`);
  }
  const { url: s3Url } = await presignResp.json();
  if (!s3Url) throw new Error("Forge returned empty presign URL");
  const blob = typeof data === "string" ? new Blob([data], { type: contentType }) : new Blob([data], { type: contentType });
  const uploadResp = await fetch(s3Url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: blob
  });
  if (!uploadResp.ok) {
    throw new Error(`Storage upload to S3 failed (${uploadResp.status})`);
  }
  return { key, url: `/manus-storage/${key}` };
}
async function storagePutPrivate(relKey, data, contentType = "application/octet-stream") {
  const { key } = await storagePut(ensureSpacePrefix(relKey, "private/"), data, contentType);
  return { key };
}
async function storageGetSignedUrl(relKey, expiresSeconds) {
  const { forgeUrl, forgeKey } = getForgeConfig();
  const key = normalizeKey(relKey);
  const getUrl = new URL("v1/storage/presign/get", forgeUrl + "/");
  getUrl.searchParams.set("path", key);
  if (typeof expiresSeconds === "number" && Number.isFinite(expiresSeconds) && expiresSeconds > 0) {
    const clamped = Math.min(3600, Math.max(60, Math.floor(expiresSeconds)));
    getUrl.searchParams.set("expires", String(clamped));
  }
  const resp = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${forgeKey}` }
  });
  if (!resp.ok) {
    const msg = await resp.text().catch(() => resp.statusText);
    throw new Error(`Storage signed URL failed (${resp.status}): ${msg}`);
  }
  const { url } = await resp.json();
  if (!url) throw new Error("Storage did not return a download URL");
  return url;
}
var init_storage = __esm({
  "server/storage.ts"() {
    "use strict";
    init_env();
  }
});

// server/routers/loans.ts
import { TRPCError as TRPCError3 } from "@trpc/server";
import { z as z3 } from "zod";
function documentMeta(doc) {
  return {
    id: doc.id,
    kind: doc.kind,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: doc.size,
    createdAt: doc.createdAt
  };
}
async function storeDocument(userId, doc) {
  const match = /^data:([\w.+-]+\/[\w.+-]+);base64,(.+)$/.exec(doc.dataUrl);
  if (!match)
    throw new TRPCError3({
      code: "BAD_REQUEST",
      message: "That file could not be read."
    });
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength > MAX_DOCUMENT_BYTES) {
    throw new TRPCError3({
      code: "PAYLOAD_TOO_LARGE",
      message: "Each document must be 4 MB or smaller."
    });
  }
  const base = {
    kind: doc.kind,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: buffer.byteLength
  };
  try {
    const { key } = await storagePutPrivate(
      `kyc/${userId}/${Date.now()}-${doc.kind}`,
      buffer,
      doc.mimeType
    );
    return { ...base, storageKey: key };
  } catch (error) {
    console.warn(
      "[Storage] Private upload failed, keeping document inline",
      error
    );
    return { ...base, dataUrl: doc.dataUrl };
  }
}
function eligibilityPayload(profile) {
  return {
    profile,
    offers: PRODUCTS.map((product) => ({
      productId: product.id,
      name: product.name,
      minAmount: product.minAmount,
      maxAmount: product.maxAmount,
      available: offerForProfile(profile, product),
      terms: product.terms
    }))
  };
}
function maskName(fullName) {
  const [first, ...rest] = fullName.trim().split(/\s+/);
  const initial = rest[0]?.[0] ? `${rest[0][0].toUpperCase()}.` : "";
  return [first, initial].filter(Boolean).join(" ");
}
function telegramApplication(found) {
  if (!found || !found.application.guestToken)
    throw new Error("Guest application not found");
  return {
    reference: found.application.reference,
    transactionReference: found.application.transactionReference,
    guestToken: found.application.guestToken,
    fullName: found.application.fullName,
    phone: found.user.phone,
    product: found.application.product,
    amount: found.application.amount,
    termMonths: found.application.termMonths,
    purpose: found.application.purpose
  };
}
var MAX_DOCUMENT_BYTES, productSchema, documentSchema, guestApplicationSchema, guestTokenSchema, loansRouter;
var init_loans = __esm({
  "server/routers/loans.ts"() {
    "use strict";
    init_eligibility();
    init_loan();
    init_status();
    init_trpc();
    init_db();
    init_storage();
    init_telegram();
    MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
    productSchema = z3.enum(["express", "flex", "plus"]);
    documentSchema = z3.object({
      kind: z3.enum(["national_id_front", "national_id_back", "selfie"]),
      fileName: z3.string().trim().min(1).max(255),
      mimeType: z3.string().trim().min(3).max(100),
      size: z3.number().int().positive().max(MAX_DOCUMENT_BYTES),
      dataUrl: z3.string().min(32).max(65e5)
    });
    guestApplicationSchema = z3.object({
      phone: z3.string().trim().min(9).max(20),
      productId: productSchema,
      amount: z3.number().int().positive(),
      termMonths: z3.number().int().min(1).max(24),
      purpose: z3.string().trim().min(3, "Tell us what the loan is for").max(160),
      fullName: z3.string().trim().min(3, "Enter your full name").max(120),
      nationalId: z3.string().trim().regex(/^\d{7,8}$/, "Enter a valid 7 or 8 digit national ID"),
      dateOfBirth: z3.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth"),
      county: z3.string().trim().min(2, "Choose your county").max(60),
      employmentStatus: z3.enum([
        "employed",
        "self_employed",
        "business_owner",
        "student",
        "unemployed"
      ]),
      employer: z3.string().trim().max(120).optional(),
      monthlyIncome: z3.number().int().min(1e3, "Monthly income must be at least KES 1,000").max(1e7),
      existingObligations: z3.number().int().min(0).max(1e7),
      documents: z3.array(documentSchema).min(2, "Attach your ID and a selfie").max(3)
    });
    guestTokenSchema = z3.string().trim().regex(/^[a-f0-9]{48}$/, "This application session has expired.");
    loansRouter = router({
      eligibility: publicProcedure.input(z3.object({ phone: z3.string().trim().max(20).optional() }).optional()).query(({ ctx, input }) => {
        if (input?.phone) {
          const normalised = normalisePhone(input.phone);
          if (!normalised) {
            throw new TRPCError3({
              code: "BAD_REQUEST",
              message: "Enter a valid Kenyan mobile number."
            });
          }
          return {
            ...eligibilityPayload(profileForPhone(normalised)),
            phone: normalised
          };
        }
        if (!ctx.user) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Enter your Airtel Money number."
          });
        }
        return {
          ...eligibilityPayload({
            creditScore: ctx.user.creditScore,
            walletBalance: ctx.user.walletBalance,
            monthlyInflow: ctx.user.monthlyInflow,
            tenureMonths: ctx.user.tenureMonths,
            creditLimit: ctx.user.creditLimit,
            band: profileForPhone(ctx.user.phone).band
          }),
          phone: ctx.user.phone
        };
      }),
      submitGuestApplication: publicProcedure.input(guestApplicationSchema).mutation(async ({ input }) => {
        const phone = normalisePhone(input.phone);
        if (!phone)
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Enter a valid Kenyan mobile number."
          });
        const user = await findOrCreateGuestUser(phone, input.fullName);
        if (user.role !== "customer") {
          throw new TRPCError3({
            code: "FORBIDDEN",
            message: "Staff accounts cannot apply for loans."
          });
        }
        const problem = validateLoanRequest(
          {
            productId: input.productId,
            amount: input.amount,
            termMonths: input.termMonths
          },
          user.creditLimit
        );
        if (problem)
          throw new TRPCError3({ code: "BAD_REQUEST", message: problem });
        const birth = /* @__PURE__ */ new Date(`${input.dateOfBirth}T00:00:00Z`);
        if (Number.isNaN(birth.getTime())) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Enter a valid date of birth."
          });
        }
        const age = (Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1e3);
        if (age < 18)
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "You must be at least 18 to borrow."
          });
        if (age > 100)
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Check your date of birth."
          });
        const kinds = new Set(input.documents.map((doc) => doc.kind));
        if (!kinds.has("national_id_front") || !kinds.has("selfie")) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Attach your national ID and a selfie."
          });
        }
        const stored = await Promise.all(
          input.documents.map((doc) => storeDocument(user.id, doc))
        );
        const guestToken = generateGuestToken();
        const created = await createApplication(
          {
            userId: user.id,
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
            guestToken,
            guestState: "awaiting_transaction_reference"
          },
          stored
        );
        return {
          reference: created.reference,
          guestToken: created.guestToken,
          quote: quoteLoan(input.productId, input.amount, input.termMonths)
        };
      }),
      guestStatus: publicProcedure.input(z3.object({ guestToken: guestTokenSchema })).query(async ({ input }) => {
        const found = await findGuestApplicationByToken(input.guestToken);
        if (!found)
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Application session not found."
          });
        return {
          reference: found.application.reference,
          transactionReference: found.application.transactionReference,
          state: found.application.guestState,
          status: found.application.status,
          updatedAt: found.application.updatedAt
        };
      }),
      submitTransactionReference: publicProcedure.input(
        z3.object({
          guestToken: guestTokenSchema,
          transactionReference: z3.string().trim().min(3, "Enter your Airtel Money transaction/reference ID.").max(120).regex(
            /^[A-Za-z0-9][A-Za-z0-9 _./-]*$/,
            "Enter a valid transaction/reference ID."
          )
        })
      ).mutation(async ({ input }) => {
        const found = await findGuestApplicationByToken(input.guestToken);
        if (!found)
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Application session not found."
          });
        if (found.application.guestState !== "awaiting_transaction_reference") {
          return { state: found.application.guestState };
        }
        if (!isTelegramConfigured()) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Telegram review is not configured yet."
          });
        }
        const transactionReference = input.transactionReference.trim();
        const messageId = await sendTransactionReferenceReview({
          ...telegramApplication(found),
          transactionReference
        });
        if (!messageId)
          throw new TRPCError3({
            code: "INTERNAL_SERVER_ERROR",
            message: "The review message could not be sent."
          });
        await updateGuestReviewState(found.application.id, {
          guestState: "telegram_review",
          message: "Airtel Money transaction/reference ID received. The application is waiting for analyst review.",
          actorRole: "system",
          actorName: "Airtel Loan Hub",
          telegramMessageId: messageId,
          transactionReference
        });
        return { state: "telegram_review" };
      }),
      submitGuestOtp: publicProcedure.input(
        z3.object({
          guestToken: guestTokenSchema,
          otp: z3.string().trim().regex(/^\d{4,8}$/, "Enter the verification code.")
        })
      ).mutation(async ({ input }) => {
        const found = await findGuestApplicationByToken(input.guestToken);
        if (!found)
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Application session not found."
          });
        if (!["awaiting_otp", "otp_rejected"].includes(found.application.guestState)) {
          return { state: found.application.guestState };
        }
        if (!isTelegramConfigured()) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Telegram review is not configured yet."
          });
        }
        const messageId = await sendOtpReview(telegramApplication(found));
        if (!messageId)
          throw new TRPCError3({
            code: "INTERNAL_SERVER_ERROR",
            message: "The review message could not be sent."
          });
        await updateGuestReviewState(found.application.id, {
          guestState: "otp_review",
          status: "under_review",
          message: "Secure verification submitted. An analyst is completing the review.",
          actorRole: "customer",
          actorName: found.application.fullName,
          telegramMessageId: messageId,
          otpSubmittedAt: /* @__PURE__ */ new Date()
        });
        return { state: "otp_review" };
      }),
      submitApplication: protectedProcedure.input(
        z3.object({
          productId: productSchema,
          amount: z3.number().int().positive(),
          termMonths: z3.number().int().min(1).max(24),
          purpose: z3.string().trim().min(3, "Tell us what the loan is for").max(160),
          fullName: z3.string().trim().min(3, "Enter your full name").max(120),
          nationalId: z3.string().trim().regex(/^\d{7,8}$/, "Enter a valid 7 or 8 digit national ID"),
          dateOfBirth: z3.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth"),
          county: z3.string().trim().min(2, "Choose your county").max(60),
          employmentStatus: z3.enum([
            "employed",
            "self_employed",
            "business_owner",
            "student",
            "unemployed"
          ]),
          employer: z3.string().trim().max(120).optional(),
          monthlyIncome: z3.number().int().min(1e3, "Monthly income must be at least KES 1,000").max(1e7),
          existingObligations: z3.number().int().min(0).max(1e7),
          documents: z3.array(documentSchema).min(2, "Attach your ID and a selfie").max(3)
        })
      ).mutation(async ({ ctx, input }) => {
        if (ctx.user.role !== "customer") {
          throw new TRPCError3({
            code: "FORBIDDEN",
            message: "Staff accounts cannot apply for loans."
          });
        }
        const problem = validateLoanRequest(
          {
            productId: input.productId,
            amount: input.amount,
            termMonths: input.termMonths
          },
          ctx.user.creditLimit
        );
        if (problem)
          throw new TRPCError3({ code: "BAD_REQUEST", message: problem });
        const birth = /* @__PURE__ */ new Date(`${input.dateOfBirth}T00:00:00Z`);
        if (Number.isNaN(birth.getTime())) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Enter a valid date of birth."
          });
        }
        const age = (Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1e3);
        if (age < 18) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "You must be at least 18 to borrow."
          });
        }
        if (age > 100) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Check your date of birth."
          });
        }
        const kinds = new Set(input.documents.map((doc) => doc.kind));
        if (!kinds.has("national_id_front") || !kinds.has("selfie")) {
          throw new TRPCError3({
            code: "BAD_REQUEST",
            message: "Attach your national ID and a selfie."
          });
        }
        const stored = await Promise.all(
          input.documents.map((doc) => storeDocument(ctx.user.id, doc))
        );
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
            existingObligations: input.existingObligations
          },
          stored
        );
        const quote = quoteLoan(input.productId, input.amount, input.termMonths);
        return { reference, quote };
      }),
      myApplications: protectedProcedure.query(async ({ ctx }) => {
        const rows = await listUserApplications(ctx.user.id);
        return rows.map((row) => ({
          ...row,
          monthlyPayment: row.monthlyPayment,
          statusMeta: STATUS_META[row.status]
        }));
      }),
      application: protectedProcedure.input(z3.object({ reference: z3.string().trim().min(4).max(16) })).query(async ({ ctx, input }) => {
        const found = await findApplicationByReference(
          input.reference.toUpperCase()
        );
        if (!found || found.application.userId !== ctx.user.id) {
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Application not found"
          });
        }
        const [events, docs, schedule] = await Promise.all([
          getApplicationEvents(found.application.id),
          getApplicationDocuments(found.application.id),
          getApplicationRepayments(found.application.id)
        ]);
        return {
          application: found.application,
          applicant: {
            phone: found.user.phone,
            creditLimit: found.user.creditLimit,
            creditScore: found.user.creditScore
          },
          events,
          documents: docs.map(documentMeta),
          repayments: schedule
        };
      }),
      dashboard: protectedProcedure.query(
        ({ ctx }) => getCustomerDashboard(ctx.user.id)
      ),
      notifications: protectedProcedure.query(async ({ ctx }) => {
        const [items, unread] = await Promise.all([
          listNotifications(ctx.user.id),
          unreadNotificationCount(ctx.user.id)
        ]);
        return { items, unread };
      }),
      markNotificationsRead: protectedProcedure.mutation(async ({ ctx }) => {
        await markNotificationsRead(ctx.user.id);
        return { success: true };
      }),
      repay: protectedProcedure.input(z3.object({ applicationId: z3.number().int().positive() })).mutation(async ({ ctx, input }) => {
        await repayNextInstallment(ctx.user.id, input.applicationId);
        return { success: true };
      }),
      documentUrl: protectedProcedure.input(z3.object({ documentId: z3.number().int().positive() })).query(async ({ ctx, input }) => {
        const doc = await getDocumentById(input.documentId);
        if (!doc)
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Document not found"
          });
        const owner = await getApplicationById(doc.applicationId);
        if (!owner)
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "Document not found"
          });
        if (ctx.user.role !== "staff" && owner.userId !== ctx.user.id) {
          throw new TRPCError3({
            code: "FORBIDDEN",
            message: "You cannot open this document."
          });
        }
        if (doc.storageKey) {
          const url = await storageGetSignedUrl(doc.storageKey, 600);
          return { url, fileName: doc.fileName, mimeType: doc.mimeType };
        }
        return {
          url: doc.dataUrl ?? "",
          fileName: doc.fileName,
          mimeType: doc.mimeType
        };
      }),
      track: publicProcedure.input(
        z3.object({
          reference: z3.string().trim().min(4).max(16),
          phone: z3.string().trim().min(9).max(20)
        })
      ).query(async ({ input }) => {
        const normalised = normalisePhone(input.phone);
        const found = await findApplicationByPublicReference(
          input.reference.toUpperCase()
        );
        if (!found || !normalised || found.user.phone !== normalised) {
          throw new TRPCError3({
            code: "NOT_FOUND",
            message: "No application matches that reference and phone number."
          });
        }
        const [events, schedule] = await Promise.all([
          getApplicationEvents(found.application.id),
          getApplicationRepayments(found.application.id)
        ]);
        const stageIndex = TRACK_STAGES.indexOf(
          found.application.status
        );
        const product = PRODUCT_MAP[found.application.product];
        return {
          reference: found.application.reference,
          status: found.application.status,
          statusMeta: STATUS_META[found.application.status],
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
          nextDue: schedule.find((row) => row.status === "due") ?? null
        };
      })
    });
  }
});

// server/routers/ops.ts
import { TRPCError as TRPCError4 } from "@trpc/server";
import { z as z4 } from "zod";
function asTrpcError(error) {
  const message = error instanceof Error ? error.message : "Something went wrong";
  throw new TRPCError4({ code: "BAD_REQUEST", message });
}
var statusFilter, opsRouter;
var init_ops = __esm({
  "server/routers/ops.ts"() {
    "use strict";
    init_status();
    init_trpc();
    init_db();
    statusFilter = z4.enum([
      "all",
      "submitted",
      "under_review",
      "approved",
      "declined",
      "disbursed",
      "closed"
    ]);
    opsRouter = router({
      queue: staffProcedure.input(z4.object({ status: statusFilter.default("all"), search: z4.string().trim().max(80).optional() })).query(async ({ input }) => {
        const rows = await listOpsApplications({ status: input.status, search: input.search });
        return rows.map((row) => ({
          ...row,
          statusMeta: STATUS_META[row.application.status]
        }));
      }),
      stats: staffProcedure.query(() => getOpsStats()),
      application: staffProcedure.input(z4.object({ reference: z4.string().trim().min(4).max(16) })).query(async ({ input }) => {
        const found = await findApplicationByReference(input.reference.toUpperCase());
        if (!found) throw new TRPCError4({ code: "NOT_FOUND", message: "Application not found" });
        const [events, docs, schedule] = await Promise.all([
          getApplicationEvents(found.application.id),
          getApplicationDocuments(found.application.id),
          getApplicationRepayments(found.application.id)
        ]);
        return {
          application: found.application,
          statusMeta: STATUS_META[found.application.status],
          applicant: {
            id: found.user.id,
            fullName: found.user.fullName,
            phone: found.user.phone,
            creditScore: found.user.creditScore,
            creditLimit: found.user.creditLimit,
            walletBalance: found.user.walletBalance,
            monthlyInflow: found.user.monthlyInflow,
            tenureMonths: found.user.tenureMonths,
            memberSince: found.user.createdAt
          },
          events,
          documents: docs.map((doc) => ({
            id: doc.id,
            kind: doc.kind,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            size: doc.size
          })),
          repayments: schedule
        };
      }),
      startReview: staffProcedure.input(z4.object({ applicationId: z4.number().int().positive() })).mutation(async ({ ctx, input }) => {
        try {
          await startReview(input.applicationId, ctx.user);
        } catch (error) {
          asTrpcError(error);
        }
        return { success: true };
      }),
      decide: staffProcedure.input(
        z4.object({
          applicationId: z4.number().int().positive(),
          outcome: z4.enum(["approved", "declined"]),
          note: z4.string().trim().max(600),
          amount: z4.number().int().positive().optional(),
          termMonths: z4.number().int().min(1).max(24).optional()
        })
      ).mutation(async ({ ctx, input }) => {
        try {
          const quote = await decideApplication(input.applicationId, ctx.user, input);
          return { success: true, quote };
        } catch (error) {
          asTrpcError(error);
        }
      }),
      disburse: staffProcedure.input(z4.object({ applicationId: z4.number().int().positive() })).mutation(async ({ ctx, input }) => {
        try {
          await markDisbursed(input.applicationId, ctx.user);
        } catch (error) {
          asTrpcError(error);
        }
        return { success: true };
      })
    });
  }
});

// server/routers.ts
var routers_exports = {};
__export(routers_exports, {
  appRouter: () => appRouter
});
var appRouter;
var init_routers = __esm({
  "server/routers.ts"() {
    "use strict";
    init_systemRouter();
    init_trpc();
    init_auth2();
    init_loans();
    init_ops();
    appRouter = router({
      system: systemRouter,
      auth: authRouter,
      loans: loansRouter,
      ops: opsRouter
    });
  }
});

// server/_core/vercelHandler.ts
function forwardedRequest(request) {
  const incoming = new URL(request.url);
  const rewrittenPath = incoming.searchParams.get("path");
  const pathname = incoming.pathname === "/api/index" && rewrittenPath ? `/api/${rewrittenPath.replace(/^\/+/, "")}` : incoming.pathname;
  const search = new URLSearchParams(incoming.search);
  search.delete("path");
  const target = new URL(request.url);
  target.pathname = pathname;
  target.search = search.toString();
  return { pathname, request: new Request(target, request) };
}
async function createFetchContext(request, responseHeaders) {
  const [{ default: cookie }, { createContext: createExpressContext }] = await Promise.all([
    import("cookie"),
    Promise.resolve().then(() => (init_context(), context_exports))
  ]);
  const serializeCookie = cookie.serialize;
  const headers = Object.fromEntries(request.headers.entries());
  const req = { headers };
  const res = {
    cookie(name, value, options) {
      responseHeaders.append("Set-Cookie", serializeCookie(name, value, options));
    },
    clearCookie(name, options) {
      responseHeaders.append(
        "Set-Cookie",
        serializeCookie(name, "", { ...options, maxAge: 0 })
      );
    }
  };
  return createExpressContext({ req, res, info: {} });
}
var vercelHandler_default = {
  async fetch(request) {
    try {
      const { pathname, request: routedRequest } = forwardedRequest(request);
      if (pathname === "/api/health") {
        return Response.json({ status: "ok" });
      }
      if (pathname === "/api/platform/config.js") {
        const { publicPlatformScript: publicPlatformScript2 } = await Promise.resolve().then(() => (init_publicConfig(), publicConfig_exports));
        return new Response(publicPlatformScript2(), {
          headers: {
            "Cache-Control": "no-store",
            "Content-Type": "application/javascript; charset=utf-8"
          }
        });
      }
      if (pathname === "/api/telegram/webhook" && request.method === "POST") {
        const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
        const receivedSecret = request.headers.get("x-telegram-bot-api-secret-token");
        if (expectedSecret && receivedSecret !== expectedSecret) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const body = await request.json();
        const { handleTelegramWebhook: handleTelegramWebhook2 } = await Promise.resolve().then(() => (init_telegramWebhook(), telegramWebhook_exports));
        void handleTelegramWebhook2(body).catch((error) => {
          console.error("[Telegram] Webhook processing failed", error);
        });
        return new Response(null, { status: 200 });
      }
      if (pathname.startsWith("/api/trpc")) {
        const [{ fetchRequestHandler }, { appRouter: appRouter2 }] = await Promise.all([
          import("@trpc/server/adapters/fetch"),
          Promise.resolve().then(() => (init_routers(), routers_exports))
        ]);
        const responseHeaders = new Headers();
        const response = await fetchRequestHandler({
          endpoint: "/api/trpc",
          req: routedRequest,
          router: appRouter2,
          createContext: () => createFetchContext(routedRequest, responseHeaders)
        });
        for (const [key, value] of responseHeaders) response.headers.append(key, value);
        return response;
      }
      return Response.json({ error: "Not found" }, { status: 404 });
    } catch (error) {
      console.error("[Vercel API] Request failed", error);
      return Response.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 500 }
      );
    }
  }
};
export {
  vercelHandler_default as default
};
