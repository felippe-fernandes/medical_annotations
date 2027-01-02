import Groq from "groq-sdk";

const PDF_HINT = "Suas anotações estão salvas e o Exportar PDF continua funcionando.";

export const AI_MESSAGES = {
  tooLarge: `Há anotações demais para um resumo só. Escolha um período menor (por exemplo, uma semana) e gere de novo.`,
  rateLimit: `O serviço de IA atingiu o limite de uso. Espere um minuto e gere de novo. Se continuar, tente amanhã. ${PDF_HINT}`,
  timeout: `O serviço de IA não respondeu a tempo. Escolha um período menor ou tente em alguns minutos. ${PDF_HINT}`,
  unavailable: `O resumo com IA está indisponível por um problema de configuração. Avise quem cuida do app. ${PDF_HINT}`,
  unknown: `O resumo com IA falhou. Use o Exportar PDF por enquanto e avise quem cuida do app. Suas anotações estão salvas.`,
};

/** Traduz a falha do provedor em uma mensagem que diz o que fazer. */
export function describeAiError(error: unknown): { message: string; status: number } {
  if (error instanceof Groq.APIConnectionError) return { message: AI_MESSAGES.timeout, status: 504 };

  const { status, error: body } = (error ?? {}) as { status?: number; error?: { error?: { code?: string } } };
  if (status === 413) return { message: AI_MESSAGES.tooLarge, status: 413 };
  if (status === 429) return { message: AI_MESSAGES.rateLimit, status: 429 };
  // Modelo desligado volta como 400, com este código.
  const noModel = body?.error?.code === "model_decommissioned";
  if (noModel || status === 401 || status === 403 || status === 404) return { message: AI_MESSAGES.unavailable, status: 503 };
  return { message: AI_MESSAGES.unknown, status: 502 };
}

/**
 * Quanto esperar antes de tentar uma única vez de novo, ou `null`. Só vale para o limite que
 * passa em segundos: o do dia pede espera longa, e pedido grande demais (413) nunca passa.
 */
export function retryWait(error: unknown): number | null {
  const { status, headers } = (error ?? {}) as { status?: number; headers?: Record<string, string | undefined> };
  if (status !== 429) return null;
  const seconds = Number(headers?.["retry-after"] ?? 2);
  return seconds >= 0 && seconds <= 10 ? Math.ceil(seconds * 1000) : null;
}
