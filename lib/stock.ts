/**
 * Quanto resta de um remédio, pela conta: o que foi informado menos o que o lembrete previa desde
 * então. É estimativa, não o que de fato foi tomado. O servidor e o navegador usam.
 */
import { localNow } from "@/lib/doses";

export const DEFAULT_ALERT_DAYS = 5;

export interface StockEntry {
  /** Nulo: a pessoa pediu para parar de avisar. */
  quantity: number | null;
  perDose: number;
  alertDays: number;
  /** Quando foi informado, e o fuso do aparelho (o do `getTimezoneOffset`). */
  at: Date | string;
  tzOffset: number;
}

export interface StockStatus {
  perDose: number;
  alertDays: number;
  remaining: number;
  /** Nulo quando não há horários no lembrete: sem eles não há o que calcular. */
  daysLeft: number | null;
  low: boolean;
}

export interface LowStock {
  id: string;
  nome: string;
  dosagem: string;
  stock: StockStatus;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** `times` são os horários que estão valendo; remédio desativado não tem nenhum. */
export function stockStatus(entry: StockEntry | undefined, times: string[], now = Date.now()): StockStatus | null {
  if (!entry || entry.quantity === null) return null;
  const from = localNow(entry.tzOffset, new Date(entry.at).getTime());
  const to = localNow(entry.tzOffset, now);
  const days = (Date.parse(to.day) - Date.parse(from.day)) / 86_400_000;
  const upTo = (time: string) => times.filter((t) => t <= time).length;
  // Os horários que passaram entre o momento informado e agora.
  const doses = days * times.length + upTo(to.time) - upTo(from.time);

  const remaining = Math.max(0, round(entry.quantity - doses * entry.perDose));
  const daily = times.length * entry.perDose;
  const daysLeft = daily ? Math.floor(round(remaining / daily)) : null;
  return {
    perDose: entry.perDose,
    alertDays: entry.alertDays,
    remaining,
    daysLeft,
    low: daysLeft !== null && daysLeft <= entry.alertDays,
  };
}

/** Os que estão acabando, dos remédios em uso. `stocks` traz só a entrada mais recente. */
export function lowStock(
  medications: { id: string; nome: string; dosagem: string; ativo: boolean; reminderTimes: string[]; stocks: StockEntry[] }[]
): LowStock[] {
  return medications.flatMap(({ id, nome, dosagem, ativo, reminderTimes, stocks }) => {
    const stock = stockStatus(stocks[0], ativo ? reminderTimes : []);
    return stock?.low ? [{ id, nome, dosagem, stock }] : [];
  });
}

export const amount = (value: number) => String(value).replace(".", ",");

export function stockPhrase({ remaining, daysLeft }: StockStatus): string {
  if (remaining <= 0) return "Pela conta, já acabou.";
  const left = `Pela conta, restam ${amount(remaining)}`;
  if (daysLeft === null) return `${left}.`;
  if (daysLeft === 0) return `${left}: acaba hoje.`;
  return `${left}: dá para mais ${daysLeft} ${daysLeft === 1 ? "dia" : "dias"}.`;
}

function readNumber(input: unknown): number | null {
  const text = typeof input === "number" ? String(input) : typeof input === "string" ? input.trim() : "";
  return /^\d{1,5}([.,]\d{1,2})?$/.test(text) ? Number(text.replace(",", ".")) : null;
}

/** A quantidade conferida, ou a frase que explica o que está errado. `quantity: null` para o aviso. */
export function parseStock(body: unknown): Pick<StockEntry, "quantity" | "perDose" | "alertDays"> | string {
  const input = (body ?? {}) as Record<string, unknown>;
  const stop = input.quantity === null;
  const quantity = stop ? null : readNumber(input.quantity);
  if (!stop && quantity === null) return "Informe quantos há agora. Só números, como 30 ou 7,5.";
  const perDose = readNumber(input.perDose ?? 1);
  if (!perDose || perDose > 999) return "Informe quanto vai em cada dose, como 1, 2 ou 0,5.";
  const alertDays = readNumber(input.alertDays ?? DEFAULT_ALERT_DAYS);
  if (!alertDays || !Number.isInteger(alertDays) || alertDays > 60) return "O aviso vai de 1 a 60 dias antes.";
  return { quantity, perDose, alertDays };
}
