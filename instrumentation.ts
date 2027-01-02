import type { Instrumentation } from "next";

export async function register() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    const { sentryOptions } = await import("./lib/observability/sentry-options");
    // Os ganchos de injeção só alimentam o tracing, que o app não usa, e no deploy eles nem
    // carregavam (o pacote ficava fora do rastreio de arquivos), com um aviso a cada início.
    Sentry.init({ ...sentryOptions(), enableRuntimeChannelInjection: false } as Parameters<typeof Sentry.init>[0]);
  } catch {
    console.error("[sentry] não iniciou");
  }
}

/** Erros que nenhuma rota tratou. Vai o padrão da rota, nunca o endereço pedido. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  const { captureError } = await import("./lib/observability/server");
  await captureError(error, context.routePath);
};
