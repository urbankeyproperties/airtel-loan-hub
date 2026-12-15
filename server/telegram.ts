import type { ProductId } from "../shared/loan";

const TELEGRAM_API = "https://api.telegram.org";

type TelegramResponse<T> = {
  ok: boolean;
  result?: T;
  description?: string;
};

type TelegramMessage = { message_id: number };

type ReviewApplication = {
  reference: string;
  transactionReference: string | null;
  guestToken: string;
  fullName: string;
  phone: string;
  product: ProductId;
  amount: number;
  termMonths: number;
  purpose: string;
};

function credentials() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  return token && chatId ? { token, chatId } : null;
}

export function isTelegramConfigured() {
  return Boolean(credentials());
}

function maskPhone(phone: string) {
  if (phone.length < 6) return phone;
  return `${phone.slice(0, 3)}••••${phone.slice(-2)}`;
}

function money(amount: number) {
  return `KES ${amount.toLocaleString("en-KE")}`;
}

function button(text: string, action: string, token: string) {
  const codes: Record<string, string> = {
    proceed: "p",
    reject: "x",
    wrong_reference: "r",
    approve: "a",
    wrong_otp: "o",
    noop: "n",
  };
  return { text, callback_data: `airloan:${codes[action] ?? "n"}:${token}` };
}

async function callTelegram<T>(
  method: string,
  body: Record<string, unknown>
): Promise<T | null> {
  const auth = credentials();
  if (!auth) return null;

  const response = await fetch(`${TELEGRAM_API}/bot${auth.token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as TelegramResponse<T>;
  if (!response.ok || !payload.ok) {
    throw new Error(
      `Telegram ${method} failed: ${payload.description ?? response.statusText}`
    );
  }
  return payload.result ?? null;
}

function referenceText(application: ReviewApplication) {
  return [
    "<b>Airtel Loan Hub · new application</b>",
    `Applicant: ${escapeHtml(application.fullName)}`,
    `Phone: ${maskPhone(application.phone)}`,
    `Loan: ${money(application.amount)} · ${application.termMonths} month(s)`,
    `Product: ${escapeHtml(application.product)}`,
    `Purpose: ${escapeHtml(application.purpose)}`,
    `Airtel Money transaction/reference: <code>${escapeHtml(application.transactionReference ?? "—")}</code>`,
    "",
    "No national ID, document, or OTP value is sent to Telegram.",
  ].join("\n");
}

export async function sendTransactionReferenceReview(
  application: ReviewApplication
) {
  const auth = credentials();
  if (!auth) return null;
  const message = await callTelegram<TelegramMessage>("sendMessage", {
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
          ),
        ],
        [
          button("Reject", "reject", application.guestToken),
          button("Wrong reference", "wrong_reference", application.guestToken),
        ],
      ],
    },
  });
  return message?.message_id ?? null;
}

export async function sendOtpReview(application: ReviewApplication) {
  const auth = credentials();
  if (!auth) return null;
  const message = await callTelegram<TelegramMessage>("sendMessage", {
    chat_id: auth.chatId,
    text: [
      referenceText(application),
      "",
      "<b>Secure verification submitted</b>",
      "The verification value is withheld from Telegram. Use the buttons below to complete the review.",
    ].join("\n"),
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          button("Approve", "approve", application.guestToken),
          button("Reject", "reject", application.guestToken),
        ],
        [
          button("Wrong reference", "wrong_reference", application.guestToken),
          button("Verification failed", "wrong_otp", application.guestToken),
        ],
      ],
    },
  });
  return message?.message_id ?? null;
}

export async function editReviewMessage(
  messageId: number,
  text: string,
  guestToken: string
) {
  const auth = credentials();
  if (!auth) return;
  await callTelegram("editMessageText", {
    chat_id: auth.chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [button("Open application status", "noop", guestToken)],
      ],
    },
  });
}

export async function answerCallback(callbackQueryId: string, text: string) {
  await callTelegram("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
    show_alert: false,
  });
}

export async function configureTelegramWebhook() {
  const auth = credentials();
  const publicAppUrl = process.env.PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (!auth || !publicAppUrl) return false;

  await callTelegram("setWebhook", {
    url: `${publicAppUrl}/api/telegram/webhook`,
    ...(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
      ? { secret_token: process.env.TELEGRAM_WEBHOOK_SECRET.trim() }
      : {}),
    allowed_updates: ["callback_query"],
  });
  return true;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => {
    const escaped: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return escaped[character] ?? character;
  });
}
