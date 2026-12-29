import { parseLocalDate } from "@/lib/dateUtils";
import { differenceInCalendarDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

/** "hoje", "ontem" ou "24 de dezembro" (com o ano só quando não é o atual). Datas em AAAA-MM-DD. */
export function friendlyDay(day: string, today: string): string {
  const date = parseLocalDate(day);
  const reference = parseLocalDate(today);
  const distance = differenceInCalendarDays(reference, date);
  if (distance === 0) return "hoje";
  if (distance === 1) return "ontem";
  const pattern = date.getFullYear() === reference.getFullYear() ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy";
  return format(date, pattern, { locale: ptBR });
}

/** "segunda-feira, 28 de dezembro". */
export const longDay = (day: string) => format(parseLocalDate(day), "EEEE, d 'de' MMMM", { locale: ptBR });

/** "seg 28", para tabelas estreitas. */
export const shortDay = (day: string) =>
  // O date-fns escreve "sab", sem acento.
  format(parseLocalDate(day), "EEEEEE d", { locale: ptBR }).replace("sab", "sáb");

/** Idade completa em anos, com datas em AAAA-MM-DD. */
export function ageOn(birth: string, today: string): number | null {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  // Ainda não fez aniversário este ano.
  const age = today.slice(5) < birth.slice(5) ? years - 1 : years;
  return age >= 0 ? age : null;
}

/** "hoje", "amanhã" ou "quinta-feira, 2 de janeiro" (com o ano só quando não é o atual). */
export function appointmentDay(day: string, today: string): string {
  const date = parseLocalDate(day);
  const reference = parseLocalDate(today);
  const distance = differenceInCalendarDays(date, reference);
  if (distance === 0) return "hoje";
  if (distance === 1) return "amanhã";
  const year = date.getFullYear() === reference.getFullYear() ? "" : " 'de' yyyy";
  return format(date, `EEEE, d 'de' MMMM${year}`, { locale: ptBR });
}
