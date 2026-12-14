import { findGuestApplicationByToken, updateGuestReviewState } from "./db";
import { answerCallback, editReviewMessage } from "./telegram";

type TelegramUpdate = {
  callback_query?: {
    id?: string;
    data?: string;
    message?: { message_id?: number };
  };
};

type CallbackAction =
  | "proceed"
  | "reject"
  | "wrong_reference"
  | "approve"
  | "wrong_otp"
  | "noop";

function parseCallback(
  data: string | undefined
): { action: CallbackAction; token: string } | null {
  const match = /^airloan:([pxraon]):([a-f0-9]{48})$/.exec(data ?? "");
  if (!match) return null;
  const actions: Record<string, CallbackAction> = {
    p: "proceed",
    x: "reject",
    r: "wrong_reference",
    a: "approve",
    o: "wrong_otp",
    n: "noop",
  };
  return { action: actions[match[1]], token: match[2] };
}

export async function handleTelegramWebhook(update: TelegramUpdate) {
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
  const finish = async (text: string) => {
    await answerCallback(callbackId, text);
    if (messageId)
      await editReviewMessage(
        messageId,
        `<b>Airtel Loan Hub</b>\n${text}`,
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
      message:
        "An analyst requested secure verification. Complete the verification step in the application.",
      actorRole: "staff",
      actorName: "Telegram reviewer",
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
      message:
        "The submitted verification could not be confirmed. Please try again in the application.",
      actorRole: "staff",
      actorName: "Telegram reviewer",
    });
    await finish("Verification marked as failed. The applicant may try again.");
    return;
  }

  if (parsed.action === "wrong_reference") {
    if (
      !["telegram_review", "otp_review"].includes(found.application.guestState)
    ) {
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
      message:
        "The application was closed because the reference confirmation failed.",
      actorRole: "staff",
      actorName: "Telegram reviewer",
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
      actorName: "Telegram reviewer",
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
      message:
        "Your application was approved. The team will contact you about disbursement.",
      actorRole: "staff",
      actorName: "Telegram reviewer",
    });
    await finish("Application approved.");
  }
}
