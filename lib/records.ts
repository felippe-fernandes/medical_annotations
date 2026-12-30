/** Registros rápidos do dia: o que cada tipo pede e como se escreve. O servidor e o navegador usam. */
export type RecordKey =
  | "pressao"
  | "glicemia"
  | "temperatura"
  | "peso"
  | "dor"
  | "banho"
  | "alimentacao"
  | "evacuacao"
  | "intercorrencia";

export interface RecordType {
  key: RecordKey;
  label: string;
  input: "pressao" | "numero" | "escala" | "marca" | "opcao" | "texto";
  unit?: string;
  decimals?: number;
  /** Fora disto é erro de digitação, e o app não aceita. */
  limit?: [number, number];
  /** Fora disto o app pede para conferir o número. Não é referência médica. */
  usual?: [number, number];
  options?: string[];
}

export const RECORD_TYPES: RecordType[] = [
  { key: "pressao", label: "Pressão", input: "pressao", unit: "mmHg" },
  { key: "glicemia", label: "Glicemia", input: "numero", unit: "mg/dL", decimals: 0, limit: [10, 1000], usual: [50, 400] },
  { key: "temperatura", label: "Temperatura", input: "numero", unit: "°C", decimals: 1, limit: [30, 45], usual: [35, 39.5] },
  { key: "peso", label: "Peso", input: "numero", unit: "kg", decimals: 1, limit: [1, 400], usual: [30, 180] },
  { key: "dor", label: "Dor", input: "escala" },
  { key: "banho", label: "Banho", input: "marca" },
  { key: "alimentacao", label: "Alimentação", input: "opcao", options: ["Comeu bem", "Comeu pouco", "Não comeu"] },
  { key: "evacuacao", label: "Fralda / evacuação", input: "opcao", options: ["Urina", "Evacuação", "Urina e evacuação"] },
  { key: "intercorrencia", label: "Intercorrência", input: "texto" },
];

/** O que vem ligado num paciente. O banco usa a mesma lista como valor inicial. */
export const DEFAULT_TYPES: RecordKey[] = ["pressao", "alimentacao", "banho", "intercorrencia"];

/** Máxima e mínima da pressão. */
export const PRESSURE = {
  high: { limit: [40, 300], usual: [80, 200] },
  low: { limit: [20, 200], usual: [40, 120] },
} as const;

export const TEXT_MAX = 500;

export const recordType = (key: string) => RECORD_TYPES.find((type) => type.key === key);
export const enabledTypes = (keys: string[]) => RECORD_TYPES.filter((type) => keys.includes(type.key));

export interface RecordValue {
  type: RecordKey;
  /** Na pressão, a máxima. */
  value: number | null;
  /** Só na pressão: a mínima. */
  value2: number | null;
  /** A opção escolhida ou o que foi escrito. */
  text: string | null;
}

export interface RecordEntry extends RecordValue {
  id: string;
  day: string;
  time: string;
  /** Quem registrou, quando não foi quem está vendo. */
  by: string | null;
  /** O nome que vai no relatório; só quando o paciente é compartilhado. */
  author: string | null;
  podeApagar: boolean;
}

const decimal = (value: number) => String(value).replace(".", ",");

/** Aceita "36,5" e "36.5", sem mais casas do que o tipo pede. */
function readNumber(input: unknown, decimals: number): number | null {
  const text = typeof input === "number" ? String(input) : typeof input === "string" ? input.trim() : "";
  const pattern = decimals ? new RegExp(`^\\d{1,4}([.,]\\d{1,${decimals}})?$`) : /^\d{1,4}$/;
  return pattern.test(text) ? Number(text.replace(",", ".")) : null;
}

const within = (value: number, [min, max]: readonly [number, number]) => value >= min && value <= max;

/** O registro conferido, ou a frase que explica o que está errado. */
export function parseRecord(body: unknown): RecordValue | string {
  const input = (body ?? {}) as Record<string, unknown>;
  const type = typeof input.type === "string" ? recordType(input.type) : undefined;
  if (!type) return "Tipo de registro desconhecido.";
  const record: RecordValue = { type: type.key, value: null, value2: null, text: null };

  switch (type.input) {
    case "pressao": {
      const high = readNumber(input.value, 0);
      const low = readNumber(input.value2, 0);
      if (high === null || low === null) return "Pressão: preencha os dois números, sem vírgula. Ex: 120 e 80.";
      if (!within(high, PRESSURE.high.limit) || !within(low, PRESSURE.low.limit)) {
        return "Pressão: confira os números. Ex: 120 e 80, e não 12 e 8.";
      }
      if (high <= low) return "Pressão: o primeiro número (máxima) precisa ser maior que o segundo (mínima).";
      return { ...record, value: high, value2: low };
    }
    case "numero": {
      const value = readNumber(input.value, type.decimals!);
      const [min, max] = type.limit!;
      if (value === null || !within(value, type.limit!)) {
        return `${type.label}: confira o número. O app aceita de ${decimal(min)} a ${decimal(max)} ${type.unit}.`;
      }
      return { ...record, value };
    }
    case "escala": {
      const value = readNumber(input.value, 0);
      return value === null || value > 10 ? `${type.label}: escolha de 0 a 10.` : { ...record, value };
    }
    case "opcao":
      return typeof input.text === "string" && type.options!.includes(input.text)
        ? { ...record, text: input.text }
        : `${type.label}: escolha uma das opções.`;
    case "texto": {
      const text = typeof input.text === "string" ? input.text.trim() : "";
      if (!text) return `${type.label}: escreva o que aconteceu.`;
      return text.length > TEXT_MAX ? `${type.label}: no máximo ${TEXT_MAX} letras.` : { ...record, text };
    }
    default:
      return record;
  }
}

/** Aviso para um número possível, mas pouco comum: quem anota confere e decide. */
export function unusual({ type, value, value2 }: RecordValue): string | null {
  const usual = recordType(type)?.usual;
  const odd =
    type === "pressao"
      ? !within(value!, PRESSURE.high.usual) || !within(value2!, PRESSURE.low.usual)
      : !!usual && !within(value!, usual);
  return odd ? "Esse número é pouco comum. Confira se digitou certo." : null;
}

/** "120 por 80 mmHg", "36,5 °C", "Comeu pouco". Vazio quando o registro é só a marca de feito. */
export function recordValue({ type, value, value2, text }: RecordValue): string {
  const { input, unit } = recordType(type) ?? {};
  if (input === "pressao") return `${value} por ${value2} ${unit}`;
  if (input === "numero") return `${decimal(value!)} ${unit}`;
  if (input === "escala") return `${value} de 10`;
  return text ?? "";
}

export function recordLine(record: RecordValue): string {
  const label = recordType(record.type)?.label ?? record.type;
  const value = recordValue(record);
  return value ? `${label}: ${value}` : label;
}

export type ReportRecord = Pick<RecordEntry, "type" | "value" | "value2" | "text" | "day" | "time" | "author">;

/**
 * Os registros que entram num relatório, agrupados por dia, do mais recente ao mais antigo. Com
 * marcações escolhidas (`onlyDays`), só os dias que têm anotação com elas.
 */
export function reportRecords<T extends { day: string; time: string }>(
  records: T[],
  range: { start?: string; end?: string },
  onlyDays?: Set<string>
): [string, T[]][] {
  const byDay = new Map<string, T[]>();
  for (const record of [...records].sort((a, b) => `${b.day} ${a.time}`.localeCompare(`${a.day} ${b.time}`))) {
    if (range.start && range.end && (record.day < range.start || record.day > range.end)) continue;
    if (onlyDays && !onlyDays.has(record.day)) continue;
    byDay.set(record.day, [...(byDay.get(record.day) ?? []), record]);
  }
  return [...byDay];
}
