/** Regras das consultas. Sem acesso a banco: o servidor e o navegador usam. */
export const STATUSES = ["agendada", "realizada", "cancelada"] as const;
export type AppointmentStatus = (typeof STATUSES)[number];

export const isStatus = (value: unknown): value is AppointmentStatus => STATUSES.includes(value as AppointmentStatus);

export const LIMITS = { professional: 120, specialty: 80, place: 160, notes: 2000 } as const;
type TextField = keyof typeof LIMITS;

/** O que a pessoa digita. */
export interface AppointmentFields {
  date: string;
  time: string;
  professional: string | null;
  specialty: string | null;
  place: string | null;
  notes: string | null;
}

export interface AppointmentState extends AppointmentFields {
  status: string;
}

const NAMES: Record<TextField, string> = {
  professional: "Profissional",
  specialty: "Especialidade",
  place: "Local",
  notes: "Observações",
};

const validDay = (day: string) =>
  /^20\d{2}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T12:00:00Z`).toJSON()?.startsWith(day) === true;

/** Os campos conferidos, ou a frase que explica o que está errado. */
export function parseAppointment(body: unknown): AppointmentFields | string {
  const input = (body ?? {}) as Record<string, unknown>;
  const { date, time } = input;
  if (typeof date !== "string" || !validDay(date)) return "Informe a data da consulta.";
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return "Informe a hora da consulta.";

  const fields: AppointmentFields = { date, time, professional: null, specialty: null, place: null, notes: null };
  for (const key of Object.keys(LIMITS) as TextField[]) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") return `${NAMES[key]}: texto inválido.`;
    const text = value.trim();
    if (text.length > LIMITS[key]) return `${NAMES[key]}: no máximo ${LIMITS[key]} letras.`;
    fields[key] = text || null;
  }
  return fields;
}

export const pickState = (a: AppointmentState): AppointmentState => ({
  date: a.date,
  time: a.time,
  professional: a.professional,
  specialty: a.specialty,
  place: a.place,
  notes: a.notes,
  status: a.status,
});

/** "Cardiologia, Dra. Ana", ou "Consulta" quando nada foi informado. */
export const appointmentTitle = (a: { specialty: string | null; professional: string | null }) =>
  [a.specialty, a.professional].filter(Boolean).join(", ") || "Consulta";

const byWhen = (a: AppointmentFields, b: AppointmentFields) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

/** As próximas (marcadas de hoje em diante, a mais perto primeiro) e o resto, do mais recente ao mais antigo. */
export function splitAppointments<T extends AppointmentState>(list: T[], today: string) {
  const isUpcoming = (a: T) => a.status === "agendada" && a.date >= today;
  return {
    upcoming: list.filter(isUpcoming).sort(byWhen),
    others: list.filter((a) => !isUpcoming(a)).sort((a, b) => byWhen(b, a)),
  };
}

/** O que das consultas entra no PDF de um período (AAAA-MM-DD; sem as duas datas, é tudo). */
export function reportAppointments<T extends AppointmentState>(
  list: T[],
  range: { start?: string; end?: string },
  today: string
) {
  const within = (day: string) => !(range.start && range.end) || (day >= range.start && day <= range.end);
  const sorted = [...list].sort(byWhen);
  const held = sorted.filter((a) => a.status === "realizada" && within(a.date));
  const next = sorted.find((a) => a.status === "agendada" && a.date >= today) ?? null;
  // Se há consulta no período, o PDF sai mesmo sem anotação.
  return { held, next, any: held.length > 0 || (!!next && within(next.date)) };
}

const brDay = (day: string) => day.split("-").reverse().join("/");

const LABELS: [keyof AppointmentState, string][] = [
  ["date", "Data"],
  ["time", "Hora"],
  ["specialty", "Especialidade"],
  ["professional", "Profissional"],
  ["place", "Local"],
  ["notes", "Observações"],
];

/** O que mudou de um estado para o seguinte, em frases curtas. */
export const changes = (before: AppointmentState, after: AppointmentState) =>
  LABELS.filter(([key]) => before[key] !== after[key]).map(([key, label]) => {
    const show = (value: string | null) => (!value ? "vazio" : key === "date" ? brDay(value) : value);
    return `${label}: ${show(before[key])} → ${show(after[key])}`;
  });
