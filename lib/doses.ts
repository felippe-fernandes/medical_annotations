/** Regras do lembrete de remédio. Sem acesso a banco: o servidor e o navegador usam. */
export const MAX_TIMES = 12;

/** Uma dose de hoje: um remédio num horário. */
export interface Dose {
  medicationId: string;
  nome: string;
  dosagem: string;
  time: string;
  /** `by` nulo é a própria pessoa que está olhando. */
  given: { id: string; by: string | null; at: string } | null;
}

export const isTime = (value: unknown): value is string =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Os horários em ordem e sem repetir; nulo quando vier algo que não é horário. */
export function parseTimes(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_TIMES || !value.every(isTime)) return null;
  return [...new Set(value)].sort();
}

/**
 * Só se marca dose de hoje. O dia é o do aparelho, que pode estar um à frente ou um atrás do
 * relógio do servidor (UTC).
 */
export const isToday = (day: unknown, now = Date.now()): day is string =>
  [-1, 0, 1].some((offset) => new Date(now + offset * 86_400_000).toISOString().slice(0, 10) === day);

/**
 * Os horários do dia de um remédio: os do lembrete, mais os que já foram dados hoje. Assim, mudar o
 * horário no meio do dia não esconde a dose que alguém já deu.
 */
export function timesOfDay(medication: { ativo: boolean; reminderTimes: string[] }, givenTimes: string[]) {
  return [...new Set([...(medication.ativo ? medication.reminderTimes : []), ...givenTimes])].sort();
}
