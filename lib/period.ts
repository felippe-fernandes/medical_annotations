/** Período dos relatórios. Datas sempre em AAAA-MM-DD; "" quer dizer sem limite. */
export type Preset = "7" | "30" | "consulta" | "tudo" | "datas";

export interface ReportNote {
  day: string;
  tags: string[];
}

export const CONSULT_TAG = "Consulta médica";

/**
 * O dia da última consulta: anotação marcada como consulta ou consulta realizada na agenda,
 * sem contar o que é depois de hoje.
 */
export const lastConsultDay = (notes: ReportNote[], today: string, consultDays: string[] = []) =>
  [...notes.filter((note) => note.tags.includes(CONSULT_TAG)).map((note) => note.day), ...consultDays]
    .filter((day) => day <= today)
    .sort()
    .at(-1) ?? null;

const daysBefore = (day: string, days: number) =>
  new Date(Date.parse(`${day}T12:00:00.000Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** Os últimos `days` dias, contando hoje: "7 dias" são sete datas, não oito. */
export const lastDays = (today: string, days: number) => ({ start: daysBefore(today, days - 1), end: today });

export function presetRange(preset: "7" | "30" | "consulta" | "tudo", today: string, consult: string | null) {
  if (preset === "tudo") return { start: "", end: "" };
  if (preset === "consulta") return { start: consult ?? "", end: consult ? today : "" };
  return lastDays(today, Number(preset));
}

/** As anotações que entram no relatório. */
export const notesInPeriod = (notes: ReportNote[], range: { start: string; end: string }, tags: string[]) =>
  notes.filter(
    (note) =>
      (!range.start || note.day >= range.start) &&
      (!range.end || note.day <= range.end) &&
      (tags.length === 0 || note.tags.some((tag) => tags.includes(tag)))
  );
