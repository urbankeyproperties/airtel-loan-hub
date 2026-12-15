import type { Request as ExpressRequest, Response as ExpressResponse } from "express";

// Vercel's current Node runtime invokes API functions with Web-standard
// Request/Response objects. Keep this adapter separate from the Express app
// used by Webdev and the production container.
function forwardedRequest(request: Request): { pathname: string; request: Request } {
  const incoming = new URL(request.url);
  const rewrittenPath = incoming.searchParams.get("path");
  const pathname =
    incoming.pathname === "/api/index" && rewrittenPath
      ? `/api/${rewrittenPath.replace(/^\/+/, "")}`
      : incoming.pathname;

  const search = new URLSearchParams(incoming.search);
  search.delete("path");
  const target = new URL(request.url);
  target.pathname = pathname;
  target.search = search.toString();

  return { pathname, request: new Request(target, request) };
}

async function createFetchContext(request: Request, responseHeaders: Headers) {
  const [{ default: cookie }, { createContext: createExpressContext }] = await Promise.all([
    import("cookie"),
    import("./context"),
  ]);
  const serializeCookie = (cookie as unknown as {
    serialize(name: string, value: string, options?: Record<string, unknown>): string;
  }).serialize;
  const headers = Object.fromEntries(request.headers.entries());
  const req = { headers } as unknown as ExpressRequest;
  const res = {
    cookie(name: string, value: string, options: Record<string, unknown>) {
      responseHeaders.append("Set-Cookie", serializeCookie(name, value, options));
    },
    clearCookie(name: string, options: Record<string, unknown>) {
      responseHeaders.append(
        "Set-Cookie",
        serializeCookie(name, "", { ...options, maxAge: 0 }),
      );
    },
  } as unknown as ExpressResponse;

  return createExpressContext({ req, res, info: {} as never });
}

export default {
  async fetch(request: Request) {
    try {
      const { pathname, request: routedRequest } = forwardedRequest(request);

      if (pathname === "/api/health") {
        return Response.json({ status: "ok" });
      }

      if (pathname === "/api/platform/config.js") {
        const { publicPlatformScript } = await import("./publicConfig");
        return new Response(publicPlatformScript(), {
          headers: {
            "Cache-Control": "no-store",
            "Content-Type": "application/javascript; charset=utf-8",
          },
        });
      }

      if (pathname === "/api/telegram/webhook" && request.method === "POST") {
        const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
        const receivedSecret = request.headers.get("x-telegram-bot-api-secret-token");
        if (expectedSecret && receivedSecret !== expectedSecret) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const body = await request.json();
        const { handleTelegramWebhook } = await import("../telegramWebhook");
        void handleTelegramWebhook(body).catch(error => {
          console.error("[Telegram] Webhook processing failed", error);
        });
        return new Response(null, { status: 200 });
      }

      if (pathname.startsWith("/api/trpc")) {
        const [{ fetchRequestHandler }, { appRouter }] = await Promise.all([
          import("@trpc/server/adapters/fetch"),
          import("../routers"),
        ]);
        const responseHeaders = new Headers();
        const response = await fetchRequestHandler({
          endpoint: "/api/trpc",
          req: routedRequest,
          router: appRouter,
          createContext: () => createFetchContext(routedRequest, responseHeaders),
        });
        for (const [key, value] of responseHeaders) response.headers.append(key, value);
        return response;
      }

      return Response.json({ error: "Not found" }, { status: 404 });
    } catch (error) {
      console.error("[Vercel API] Request failed", error);
      return Response.json(
        { error: error instanceof Error ? error.message : String(error) },
        { status: 500 },
      );
    }
  },
};
