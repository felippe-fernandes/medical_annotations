/** Link temporário do relatório para o médico. O servidor e o navegador usam. */
import { cleanFocus } from "@/lib/focus";

/** A página pública. O token vai depois do "#", que o navegador não manda para o servidor. */
export const REPORT_PATH = "/relatorio";

export const EXPIRY_DAYS = [1, 7, 30] as const;
export const DEFAULT_EXPIRY_DAYS = 7;

export const reportUrl = (origin: string, token: string) => `${origin}${REPORT_PATH}#${token}`;

export interface LinkFields {
  /** AAAA-MM-DD; nulo é desde o começo. */
  periodStart: string | null;
  periodEnd: string;
  tags: string[];
  /** Só os exames escolhidos entram. */
  examIds: string[];
  /** O destaque para o médico; nulo é sem. */
  focus: string | null;
  days: number;
}

const validDay = (day: unknown): day is string =>
  typeof day === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T12:00:00Z`).toJSON()?.startsWith(day) === true;

/**
 * Os campos conferidos, ou a frase que explica o que está errado. `latest` é o último dia que o
 * período pode alcançar: o link não mostra o que for anotado depois de criado.
 */
export function parseReportLink(body: unknown, latest: string): LinkFields | string {
  const input = (body ?? {}) as Record<string, unknown>;
  const { start, end, tags = [], examIds = [], days = DEFAULT_EXPIRY_DAYS } = input;
  if (!validDay(end) || end > latest) return "O período precisa terminar hoje ou antes.";
  if (start && (!validDay(start) || start > end)) return "Confira as datas do período.";
  if (!Array.isArray(tags) || tags.length > 20 || !tags.every((tag) => typeof tag === "string" && tag.length <= 60)) {
    return "Marcações inválidas.";
  }
  if (!Array.isArray(examIds) || examIds.length > 30 || !examIds.every((id) => typeof id === "string" && id.length <= 40)) {
    return "Exames inválidos.";
  }
  if (!(EXPIRY_DAYS as readonly unknown[]).includes(days)) return "Escolha por quanto tempo o link vale.";
  return { focus: cleanFocus(input.focus) || null, periodStart: validDay(start) ? start : null, periodEnd: end, tags: tags as string[], examIds: [...new Set(examIds as string[])], days: days as number };
}

const brDay = (day: string) => day.split("-").reverse().join("/");

export const periodLabel = ({ periodStart, periodEnd }: Pick<LinkFields, "periodStart" | "periodEnd">) =>
  periodStart ? `${brDay(periodStart)} a ${brDay(periodEnd)}` : `tudo até ${brDay(periodEnd)}`;

/** Um item de GET /api/report-links. */
export interface ReportLinkItem {
  id: string;
  periodStart: string | null;
  periodEnd: string;
  tags: string[];
  expiresAt: string;
  /** Quem criou, quando não foi quem está vendo. */
  by: string | null;
  opens: number;
  lastOpenedAt: string | null;
}
