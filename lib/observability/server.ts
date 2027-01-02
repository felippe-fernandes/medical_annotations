import { headers } from "next/headers";
import { after } from "next/server";
import { errorDetails } from "./error-details";
import { eventProperties, type EventDetails, type EventName } from "./events";
import { posthogEnv, posthogMode } from "./posthog-gate";

/** Host pedido pelo navegador. Fora de uma requisição não há prova, e nada é enviado. */
function requestHost(): Promise<string | null> {
  try {
    return headers().then(
      (list) => list.get("host"),
      () => null
    );
  } catch {
    return Promise.resolve(null);
  }
}

async function send(host: Promise<string | null>, userId: string, event: EventName, details?: EventDetails) {
  try {
    const mode = posthogMode(posthogEnv(), await host);
    if (!mode) return;
    const { PostHog } = await import("posthog-node");
    const client = new PostHog(process.env.NEXT_PUBLIC_POSTHOG_KEY as string, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
      disableGeoip: true,
      requestTimeout: 3000,
    });
    await client.captureImmediate({
      distinctId: mode.teste ? "teste:anonimo" : userId,
      event,
      properties: {
        ...eventProperties(event, details),
        ambiente: mode.ambiente,
        ...(mode.teste && { $process_person_profile: false }),
      },
    });
    await client.shutdown(3000);
  } catch {
    console.error("[posthog] evento não enviado:", event);
  }
}

/** Fora de produção não faz nada. Quando envia, é depois da resposta e nunca derruba a ação. */
export function track(userId: string, event: EventName, details?: EventDetails): void {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  const host = requestHost();
  try {
    after(() => send(host, userId, event, details));
  } catch {
    void send(host, userId, event, details);
  }
}

/**
 * Erro tratado numa rota. No log vão rota, tipo, código e nomes do schema; a mensagem, que
 * pode repetir o que seria gravado, só vai para o Sentry, e mascarada (sentry-options.ts).
 */
export async function captureError(error: unknown, rota: string, extra: { modelo_ia?: string } = {}): Promise<void> {
  const name = error instanceof Error ? error.name : typeof error;
  const details = Object.entries({ ...errorDetails(error), ...extra }).map(([key, value]) => ` ${key}=${value}`);
  console.error(`[erro] rota=${rota} tipo=${name}${details.join("")}`);
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, { tags: { rota, ...extra } });
    await Sentry.flush(2000);
  } catch {
    console.error("[sentry] erro não enviado");
  }
}
