/**
 * Eventos de produto: lista fechada. Só o que está aqui sai do app, e nada aqui é
 * conteúdo médico. Nunca acrescente nome, data de nascimento, descrição, medicação,
 * dosagem, humor, tag ou texto de IA.
 */
export const EVENT_NAMES = [
  "login_concluido",
  "paciente_criado",
  "nota_diaria_criada",
  "nota_horaria_criada",
  "medicamento_criado",
  "medicamento_alterado",
  "resumo_ia_gerado",
  "pdf_exportado",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export const MEDICATION_FIELDS = ["nome", "dosagem", "frequencia", "observacoes", "ativo"] as const;

export interface EventDetails {
  /** medicamento_alterado: o NOME do campo, nunca o valor. */
  campo?: string;
  /** resumo_ia_gerado */
  sucesso?: boolean;
  /** Houve destaque, sim ou não: o texto nunca. */
  com_foco?: boolean;
  duracao_ms?: number;
}

export function eventProperties(event: EventName, details: EventDetails = {}): Record<string, string | number | boolean> {
  const properties: Record<string, string | number | boolean> = {};
  if (event === "medicamento_alterado" && (MEDICATION_FIELDS as readonly string[]).includes(details.campo ?? "")) {
    properties.campo = details.campo as string;
  }
  if (event === "resumo_ia_gerado") {
    if (typeof details.sucesso === "boolean") properties.sucesso = details.sucesso;
    if (typeof details.com_foco === "boolean") properties.com_foco = details.com_foco;
    if (Number.isFinite(details.duracao_ms)) properties.duracao_ms = Math.round(details.duracao_ms as number);
  }
  return properties;
}
