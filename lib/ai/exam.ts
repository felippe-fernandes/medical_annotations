/**
 * A IA lê um exame e propõe valores. Nada daqui é gravado: uma pessoa confere antes. Em PDF, o
 * que o modelo devolve e não está escrito no arquivo é descartado.
 */
import { MAX_RESULTS, parseResults, type ExamResult } from "@/lib/exams";
import { textModel } from "./model";
import Groq from "groq-sdk";

/** Cabe no limite por minuto do plano gratuito junto com a resposta. */
const MAX_TEXT = 12_000;

/**
 * PDF usa o modelo de texto do resumo. Foto precisa de um modelo de imagem, que só liga com
 * GROQ_VISION_MODEL: os da Groq são "Preview", que ela diz não usar em produção.
 */
export const readingSupport = () => ({
  pdf: !!process.env.GROQ_API_KEY,
  photo: !!process.env.GROQ_API_KEY && !!process.env.GROQ_VISION_MODEL,
});

const INSTRUCTIONS = `Você transcreve os resultados de um exame. Responda só com JSON, no formato
{"valores":[{"nome":"","valor":"","unidade":"","referencia":""}]}.
Copie exatamente o que está escrito. Se não der para ler um valor, use null. Nunca calcule,
interprete, converta nem complete. Não inclua nome, documento nem outro dado de quem fez o exame.`;

/** O problema é do arquivo, não do serviço: a mensagem vai para a tela. */
export class Unreadable extends Error {}

const simple = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");

/** O valor aparece no texto como um pedaço inteiro: "5" não vale por estar dentro de "15" ou "5,2". */
function written(source: string, value: string | null) {
  if (!value) return false;
  const escaped = simple(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}]|\\p{N}[.,])${escaped}(?![\\p{L}\\p{N}]|[.,]\\p{N})`, "u").test(source);
}

export function onlyWritten(results: ExamResult[], source: string): ExamResult[] {
  const text = simple(source);
  return results
    .filter(({ name }) => written(text, name.split(/[^\p{L}\p{N}]+/u).find(Boolean) ?? null))
    .map(({ name, value, unit, reference }) => ({
      name,
      value: written(text, value) ? value : null,
      unit: unit && text.includes(simple(unit)) ? unit : null,
      reference: reference && text.includes(simple(reference)) ? reference : null,
    }));
}

/** Os nomes em português da resposta para os do app. */
const toResults = (values: unknown) =>
  Array.isArray(values)
    ? values.slice(0, MAX_RESULTS).map((item) => ({ name: item?.nome, value: item?.valor, unit: item?.unidade, reference: item?.referencia }))
    : values;

async function pdfText(bytes: Uint8Array) {
  const { extractText } = await import("unpdf");
  const { text } = await extractText(bytes, { mergePages: true }).catch(() => ({ text: "" }));
  if (text.trim().length < 20) {
    throw new Unreadable("Não há texto neste PDF (deve ser uma imagem escaneada). Digite os valores à mão.");
  }
  return text;
}

/** O modelo que lê este tipo de arquivo. */
export const readingModel = (contentType: string) =>
  contentType === "application/pdf" ? textModel() : process.env.GROQ_VISION_MODEL!;

export async function readExam(bytes: Uint8Array<ArrayBuffer>, contentType: string) {
  const isPdf = contentType === "application/pdf";
  // A extração fica com uma cópia: o pdf.js toma posse do que recebe.
  const source = isPdf ? await pdfText(bytes.slice()) : "";

  const groq = new Groq();
  const completion = await groq.chat.completions.create({
    model: readingModel(contentType),
    temperature: 0,
    max_completion_tokens: 3000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: INSTRUCTIONS },
      {
        role: "user",
        content: isPdf
          ? source.slice(0, MAX_TEXT)
          : [{ type: "image_url", image_url: { url: `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}` } }],
      },
    ],
  });

  const answer = JSON.parse(completion.choices[0]?.message?.content ?? "");
  const results = parseResults(toResults((answer as { valores?: unknown } | null)?.valores));
  if (!results) throw new Error("Resposta da IA fora do formato");
  return { results: isPdf ? onlyWritten(results, source) : results, partial: source.length > MAX_TEXT };
}

