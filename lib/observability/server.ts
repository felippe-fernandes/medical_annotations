import { after } from "next/server";
import { eventProperties, type EventDetails, type EventName } from "./events";

async function send(userId: string, event: EventName, details?: EventDetails) {
  try {
    const { PostHog } = await import("posthog-node");
    const client = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY as string, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
      disableGeoip: true,
      requestTimeout: 3000,
    });
    await client.captureImmediate({ distinctId: userId, event, properties: eventProperties(event, details) });
    await client.shutdown(3000);
  } catch {
    console.error("[posthog] evento não enviado:", event);
  }
}

/** Sem chave não faz nada. Com chave, envia depois da resposta e nunca derruba a ação. */
export function track(userId: string, event: EventName, details?: EventDetails): void {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  try {
    after(() => send(userId, event, details));
  } catch {
    void send(userId, event, details);
  }
}

/**
 * Erro tratado numa rota. No log e no Sentry vão só rota, tipo e código: a mensagem de
 * um erro do Prisma pode repetir o conteúdo que seria gravado.
 */
export async function captureError(error: unknown, rota: string): Promise<void> {
  const name = error instanceof Error ? error.name : typeof error;
  const code = (error as { code?: unknown } | null)?.code;
  console.error(`[erro] rota=${rota} tipo=${name}${typeof code === "string" ? ` codigo=${code}` : ""}`);
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, { tags: { rota } });
    await Sentry.flush(2000);
  } catch {
    console.error("[sentry] erro não enviado");
  }
}
