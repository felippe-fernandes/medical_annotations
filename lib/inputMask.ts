/**
 * Texto digitado nos campos de data (dd/mm/aaaa) e hora (24h). O valor entregue ao app
 * continua no formato gravado: "aaaa-mm-dd" e "HH:mm".
 */

function mask(raw: string, sizes: number[], separator: string): string {
  // "1/" vira "01/": só quando o separador acabou de ser digitado, para não mexer
  // no meio do texto enquanto a pessoa corrige.
  const padded = raw.replace(/(^|\D)(\d)\D$/, "$10$2");
  let digits = padded.replace(/\D/g, "").slice(0, sizes.reduce((a, b) => a + b, 0));

  const groups: string[] = [];
  for (const size of sizes) {
    if (!digits) break;
    groups.push(digits.slice(0, size));
    digits = digits.slice(size);
  }
  return groups.join(separator);
}

export const maskDate = (raw: string) => mask(raw, [2, 2, 4], "/");
export const maskTime = (raw: string) => mask(raw, [2, 2], ":");

/** "31/12/2026" para "2026-12-31"; vazio se incompleta ou se o dia não existir. */
export function parseDateText(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return "";
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const exists =
    date.getUTCDate() === Number(day) && date.getUTCMonth() === Number(month) - 1;
  return exists && Number(year) >= 1900 ? `${year}-${month}-${day}` : "";
}

export function formatDateText(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

export function parseTimeText(text: string): string {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : "";
}
