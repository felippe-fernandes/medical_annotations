/**
 * O que pode sair para o Sentry e o PostHog. Tudo é remontado a partir de listas de
 * permissão: o que não está nomeado aqui não vai. Funções puras.
 */
import { EVENT_NAMES, MEDICATION_FIELDS } from "./events";

/** Pedaços fixos das rotas do app. Qualquer outro pedaço é um id e vira `:id`. */
const STATIC_SEGMENTS = new Set([
  "api", "ai", "ajuda", "tour", "resumo", "auth", "dashboard", "stats", "dev", "erro-teste", "export", "lixeira",
  "trash", "report-links", "shared-report", "relatorio", "login", "mais", "today", "register", "forgot-password", "reset-password", "medications", "notes", "hourly", "new", "edit", "patients", "tags",
]);

/** Um endereço vira nome de tela: sem host, sem query, sem hash e sem id. */
export function routePattern(address: string): string {
  const path = address.replace(/^[a-z]+:\/\/[^/]+/i, "").split(/[?#]/)[0] ?? "";
  return path.split("/").map((part) => (!part || STATIC_SEGMENTS.has(part) ? part : ":id")).join("/") || "/";
}

/** Só o código de erro do banco sobrevive: mensagens de erro podem citar o que foi digitado. */
export function safeErrorValue(value: unknown): string {
  const code = typeof value === "string" ? value.match(/\b(P\d{4}|SQLSTATE [0-9A-Z]{5})\b/)?.[1] : undefined;
  return code ?? "[mensagem removida]";
}

const file = (value: unknown) => (typeof value === "string" ? value.split(/[?#]/)[0] : undefined);

/** `beforeSend` do Sentry: só erros, com tipo e pilha. */
export function scrubSentryEvent(event: any): any {
  if (event.type || !event.exception?.values?.length) return null;
  return {
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    environment: event.environment,
    sdk: event.sdk,
    debug_meta: event.debug_meta,
    user: event.user?.id ? { id: event.user.id } : undefined,
    tags: { rota: typeof event.tags?.rota === "string" ? routePattern(event.tags.rota) : undefined },
    exception: {
      values: event.exception.values.map((v: any) => ({
        type: v.type,
        value: safeErrorValue(v.value),
        mechanism: v.mechanism && { type: v.mechanism.type, handled: v.mechanism.handled },
        stacktrace: v.stacktrace && {
          frames: (v.stacktrace.frames ?? []).map((f: any) => ({
            filename: file(f.filename),
            abs_path: file(f.abs_path),
            function: f.function,
            module: f.module,
            lineno: f.lineno,
            colno: f.colno,
            in_app: f.in_app,
          })),
        },
      })),
    },
  };
}

const POSTHOG_PROPERTIES = new Set([
  "token", "distinct_id", "$device_id", "$user_id", "$anon_distinct_id", "$session_id", "$window_id",
  "$insert_id", "$time", "$lib", "$lib_version", "$process_person_profile", "$is_identified",
]);
const ALLOWED_EVENTS = new Set<string>([...EVENT_NAMES, "$pageview", "$identify"]);

/** `before_send` do posthog-js. */
export function scrubPosthogEvent(event: any): any {
  if (!event || !ALLOWED_EVENTS.has(event.event)) return null;
  const properties: Record<string, unknown> = { $geoip_disable: true };
  for (const [key, value] of Object.entries(event.properties ?? {})) {
    if (POSTHOG_PROPERTIES.has(key)) properties[key] = value;
  }
  const { $pathname, campo } = event.properties ?? {};
  if (typeof $pathname === "string") properties.$pathname = properties.$current_url = routePattern($pathname);
  if ((MEDICATION_FIELDS as readonly string[]).includes(campo)) properties.campo = campo;
  return { uuid: event.uuid, event: event.event, timestamp: event.timestamp, properties };
}
