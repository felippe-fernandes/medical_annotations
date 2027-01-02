/**
 * O que pode sair para o Sentry e o PostHog. Tudo é remontado a partir de listas de
 * permissão: o que não está nomeado aqui não vai. Funções puras.
 */
import { errorDetails, maskMessage } from "./error-details";
import { EVENT_NAMES, MEDICATION_FIELDS } from "./events";

/** Pedaços fixos das rotas do app. Qualquer outro pedaço é um id e vira `:id`. */
const STATIC_SEGMENTS = new Set([
  "acesso", "admin", "ai", "ambiente", "ajuda", "api", "appointments", "auth", "dashboard", "dev", "doses", "edit", "erro-teste", "export",
  "forgot-password", "health", "hourly", "lixeira", "login", "mais", "medications", "medications-export", "members", "exam", "exams", "file", "read", "new", "notes",
  "patients", "preferences", "quick-types", "records", "register", "relatorio", "report-links", "reset-password",
  "resumo", "shared-report", "stats", "stock", "tags", "today", "tour", "trash",
]);

/** `[id]` e `[...all]` são o nome do parâmetro, escrito no código, e não o valor. */
const PARAMETER = /^\[{1,2}(\.\.\.)?[A-Za-z]+\]{1,2}$/;

/** Um endereço vira nome de tela: sem host, sem query, sem hash e sem id. */
export function routePattern(address: string): string {
  const path = address.replace(/^[a-z]+:\/\/[^/]+/i, "").split(/[?#]/)[0] ?? "";
  return (
    path
      .split("/")
      .map((part) => (!part || STATIC_SEGMENTS.has(part) || PARAMETER.test(part) ? part : ":id"))
      .join("/") || "/"
  );
}

/** A tag `rota`: um endereço, ou o rótulo que o código dá a um erro fora de rota ("auth:…"). */
const route = (value: unknown) => {
  if (typeof value !== "string") return undefined;
  return /^[a-z]+(:[a-z-]+)+$/.test(value) ? value : routePattern(value);
};

const file = (value: unknown) => (typeof value === "string" ? value.split(/[?#]/)[0] : undefined);

/**
 * O leitor de pilha do Sentry trata qualquer linha da mensagem com "at " como linha de pilha, e
 * o texto viraria "nome de arquivo". Só passa o que tem número de linha e cara de arquivo.
 */
const SOURCE_FILE = /^(node:[\w./-]+|[^\s"'`]*\.[cm]?[jt]sx?)$/;
const isCodeFrame = (frame: any) => typeof frame.lineno === "number" && SOURCE_FILE.test(file(frame.filename) ?? "");
const functionName = (value: unknown) =>
  typeof value === "string" && /^[\w$.<>#\[\] ?]{0,120}$/.test(value) ? value : undefined;

/** A tag `modelo_ia`: o nome do modelo, que vem da configuração do app. */
const aiModel = (value: unknown) =>
  typeof value === "string" && /^[\w.\/-]{2,60}$/.test(value) ? value : undefined;

/** `beforeSend` do Sentry: só erros, com tipo, pilha, código e nomes do schema. */
export function scrubSentryEvent(event: any, hint?: { originalException?: unknown }): any {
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
    tags: { rota: route(event.tags?.rota), modelo_ia: aiModel(event.tags?.modelo_ia), ...errorDetails(hint?.originalException) },
    exception: {
      values: event.exception.values.map((v: any) => ({
        type: v.type,
        value: maskMessage(v.value),
        mechanism: v.mechanism && { type: v.mechanism.type, handled: v.mechanism.handled },
        stacktrace: v.stacktrace && {
          frames: (v.stacktrace.frames ?? []).filter(isCodeFrame).map((f: any) => ({
            filename: file(f.filename),
            abs_path: file(f.abs_path),
            function: functionName(f.function),
            module: typeof f.module === "string" && !/\s/.test(f.module) ? f.module : undefined,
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
