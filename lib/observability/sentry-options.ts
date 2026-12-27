import { scrubSentryEvent } from "./scrub";

/** Igual no servidor e no navegador. Sem tracing, replay, breadcrumbs ou sessões. */
export const sentryOptions = () => ({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "local",
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA,
  sendDefaultPii: false,
  sendClientReports: false,
  beforeBreadcrumb: () => null,
  beforeSend: scrubSentryEvent,
  integrations: (defaults: { name: string }[]) =>
    defaults.filter((integration) => integration.name !== "BrowserSession"),
});
