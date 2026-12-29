import type { EventDetails, EventName } from "./events";
import { eventProperties } from "./events";
import { posthogEnv, posthogMode } from "./posthog-gate";
import { routePattern, scrubPosthogEvent } from "./scrub";
import { sentryOptions } from "./sentry-options";

/**
 * Lado do navegador. O Sentry só é baixado quando há DSN, o PostHog só quando o portão
 * (posthog-gate.ts) libera, e nenhuma falha daqui chega à tela.
 */
let posthog: Promise<typeof import("posthog-js").default> | null = null;
let sentry: Promise<typeof import("@sentry/nextjs")> | null = null;

export const observabilityEnabled = () =>
  Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY || process.env.NEXT_PUBLIC_SENTRY_DSN);

export function getSentry() {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return null;
  sentry ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init(sentryOptions() as Parameters<typeof Sentry.init>[0]);
    return Sentry;
  });
  return sentry;
}

const browserMode = () => (typeof window === "undefined" ? null : posthogMode(posthogEnv(), window.location.hostname));

export function getPosthog() {
  const mode = browserMode();
  if (!mode) return null;
  posthog ??= import("posthog-js").then(({ default: client }) => {
    client.init(process.env.NEXT_PUBLIC_POSTHOG_KEY as string, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_heatmaps: false,
      capture_performance: false,
      // Dado médico: replay nunca.
      disable_session_recording: true,
      disable_surveys: true,
      disable_external_dependency_loading: true,
      // Nenhuma flag é usada; o app não depende do PostHog para nada.
      advanced_disable_flags: true,
      save_referrer: false,
      save_campaign_params: false,
      person_profiles: "identified_only",
      persistence: "localStorage",
      before_send: (event) => {
        const clean = scrubPosthogEvent(event);
        if (!clean) return null;
        clean.properties.ambiente = mode.ambiente;
        if (mode.teste) clean.properties.$process_person_profile = false;
        return clean;
      },
    });
    return client;
  });
  return posthog;
}

const ignore = () => {};

export function pageview(path: string) {
  getPosthog()?.then((client) => client.capture("$pageview", { $pathname: routePattern(path) })).catch(ignore);
}

export function capture(event: EventName, details?: EventDetails) {
  getPosthog()?.then((client) => client.capture(event, eventProperties(event, details))).catch(ignore);
}

/** Só o id opaco do usuário. Sem e-mail, sem nome. */
export function identify(userId: string) {
  // No modo de teste o PostHog fica anônimo.
  if (!browserMode()?.teste) getPosthog()?.then((client) => client.identify(userId)).catch(ignore);
  getSentry()?.then((Sentry) => Sentry.setUser({ id: userId })).catch(ignore);
}

/** Ao sair: o que vier depois neste aparelho pode ser de outra pessoa. */
export function forgetUser() {
  getPosthog()?.then((client) => client.reset()).catch(ignore);
  getSentry()?.then((Sentry) => Sentry.setUser(null)).catch(ignore);
}

export function reportError(error: unknown) {
  getSentry()?.then((Sentry) => Sentry.captureException(error)).catch(ignore);
}
