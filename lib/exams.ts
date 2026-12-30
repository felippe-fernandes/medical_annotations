/** Exames: limites e formato dos valores. O servidor e o navegador usam. */

/** A Vercel recusa pedidos acima de 4,5 MB; o arquivo sobe pelo servidor. */
export const MAX_EXAM_BYTES = 4 * 1024 * 1024;

export const TOO_BIG = "O arquivo passa de 4 MB, o limite. Envie uma foto, ou um PDF menor (por exemplo, só as páginas com os resultados).";
export const WRONG_TYPE = "Só entram foto (JPG, PNG ou WEBP) e PDF.";

/** O tipo pelo conteúdo, não pelo nome nem pelo que o navegador diz. */
export function sniffType(bytes: Uint8Array) {
  const starts = (text: string, at = 0) => [...text].every((char, i) => bytes[at + i] === char.charCodeAt(0));
  if (starts("%PDF-")) return "application/pdf";
  if (starts("\xff\xd8\xff")) return "image/jpeg";
  if (starts("\x89PNG\r\n\x1a\n")) return "image/png";
  if (starts("RIFF") && starts("WEBP", 8)) return "image/webp";
  return null;
}

export const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface ExamResult {
  name: string;
  /** Nulo: não deu para ler, e ninguém digitou. */
  value: string | null;
  unit: string | null;
  reference: string | null;
}

export const MAX_RESULTS = 100;

const text = (value: unknown, max: number) => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  return String(value).trim().slice(0, max) || null;
};

/** Os valores conferidos, ou nulo se o formato não é o esperado. Linha sem nome não entra. */
export function parseResults(input: unknown): ExamResult[] | null {
  if (!Array.isArray(input) || input.length > MAX_RESULTS) return null;
  const results: ExamResult[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return null;
    const { name, value, unit, reference } = item as Record<string, unknown>;
    const label = text(name, 120);
    if (label) results.push({ name: label, value: text(value, 120), unit: text(unit, 40), reference: text(reference, 160) });
  }
  return results;
}

export const shortDate = (day: string) => day.split("-").reverse().join("/");

export const resultLine = ({ name, value, unit, reference }: ExamResult) =>
  `${name}: ${value ? [value, unit].filter(Boolean).join(" ") : "não lido"}${reference ? ` (referência: ${reference})` : ""}`;

/** Um exame como entra no relatório e no link para o médico. */
export interface ReportExam {
  id: string;
  day: string;
  kind: string;
  contentType: string;
  results: ExamResult[];
}

/** Um item de GET /api/exams. */
export interface ExamItem extends Omit<ReportExam, "results"> {
  size: number;
  by: string;
  /** Nulo: ninguém conferiu os valores. */
  results: ExamResult[] | null;
}

export interface ExamList {
  /** Falso: o armazenamento não está configurado neste ambiente. */
  enabled: boolean;
  podeEnviar: boolean;
  podeExcluir: boolean;
  /** O que a IA consegue ler neste ambiente. */
  reading: { pdf: boolean; photo: boolean };
  exams: ExamItem[];
}
