/** Regras do lembrete de remédio. Sem acesso a banco: o servidor e o navegador usam. */
export const MAX_TIMES = 12;

/** Uma dose de hoje: um remédio num horário. */
export interface Dose {
  medicationId: string;
  /** AAAA-MM-DD: o dia da dose, que pode ser ontem. */
  day: string;
  yesterday: boolean;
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

/** Até essa hora do aparelho, o que ficou pendente ontem continua na tela. */
export const YESTERDAY_UNTIL = "12:00";

/** `offset` é o do `getTimezoneOffset` do aparelho: minutos que faltam para chegar ao UTC. */
export const isOffset = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= -840 && (value as number) <= 840;

/** O dia e a hora no aparelho, a partir do relógio do servidor. */
export function localNow(offset: number, now = Date.now()) {
  const iso = new Date(now - offset * 60_000).toISOString();
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export const previousDay = (day: string) =>
  new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** O momento exato de um horário do aparelho. */
export const instantOf = (day: string, time: string, offset: number) =>
  new Date(Date.parse(`${day}T${time}:00Z`) + offset * 60_000);

export interface Schedule {
  ativo: boolean;
  reminderTimes: string[];
  createdAt: Date;
  /** As mudanças de "horarios" e "ativo" depois do instante que interessa. */
  changes: { campo: string; valorAnterior: string | null; createdAt: Date }[];
}

/** Os horários do lembrete como valiam num momento passado, pelo histórico do remédio. */
function scheduleAt(medication: Schedule, instant: Date): string[] {
  if (medication.createdAt > instant) return [];
  // A primeira mudança depois do instante guarda como estava nele.
  const before = (campo: string) =>
    medication.changes
      .filter((c) => c.campo === campo && c.createdAt > instant)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];

  const active = before("ativo");
  if (!(active ? active.valorAnterior === "true" : medication.ativo)) return [];
  const times = before("horarios");
  return times ? (times.valorAnterior?.split(", ").filter(isTime) ?? []) : medication.reminderTimes;
}

/**
 * Os horários que o remédio tinha ontem. Horário criado hoje não vira pendência de ontem, e remédio
 * desativado agora não pede dose nenhuma.
 */
export function yesterdayTimes(medication: Schedule, yesterday: string, offset: number): string[] {
  if (!medication.ativo) return [];
  const candidates = new Set([
    ...medication.reminderTimes,
    ...medication.changes.flatMap((c) => (c.campo === "horarios" ? (c.valorAnterior?.split(", ") ?? []) : [])),
  ]);
  return [...candidates]
    .filter((time) => isTime(time) && scheduleAt(medication, instantOf(yesterday, time, offset)).includes(time))
    .sort();
}

/**
 * Os horários do dia de um remédio: os do lembrete, mais os que já foram dados hoje. Assim, mudar o
 * horário no meio do dia não esconde a dose que alguém já deu.
 */
export function timesOfDay(medication: { ativo: boolean; reminderTimes: string[] }, givenTimes: string[]) {
  return [...new Set([...(medication.ativo ? medication.reminderTimes : []), ...givenTimes])].sort();
}
