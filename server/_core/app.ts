import "dotenv/config";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { handleTelegramWebhook } from "../telegramWebhook";

export function createApp() {
  const app = express();

  // Keep the existing upload size for KYC documents in the managed/container runtime.
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });

  app.post("/api/telegram/webhook", (req, res) => {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const receivedSecret = req.headers["x-telegram-bot-api-secret-token"];
    if (expectedSecret && receivedSecret !== expectedSecret) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    res.sendStatus(200);
    void handleTelegramWebhook(req.body).catch(error => {
      console.error("[Telegram] Webhook processing failed", error);
    });
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  return app;
}
