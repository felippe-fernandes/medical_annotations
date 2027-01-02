/** O que a pessoa quer destacar no resumo e no link para o médico. O servidor e o navegador usam. */
export const FOCUS_MAX = 200;

export const FOCUS_SUGGESTIONS = ["Convulsões", "Sono", "Alimentação", "Humor/comportamento", "Medicamentos"];

/** Uma linha só, sem os sinais que mudariam a formatação do relatório. */
export const cleanFocus = (value: unknown) =>
  typeof value === "string" ? value.replace(/[*#|`]/g, "").replace(/\s+/g, " ").trim().slice(0, FOCUS_MAX).trim() : "";
