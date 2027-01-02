import type { Nivel } from "@/lib/db/scope";

/**
 * Os níveis como aparecem na tela. Vai para o navegador, por isso fica fora de lib/db.
 * Os valores do banco são os antigos; só o nome mostrado mudou.
 */
export const NIVEIS_NA_TELA: { value: Nivel; label: string; explica: string }[] = [
  { value: "parente", label: "Leitor", explica: "Vê anotações, remédios, exames, registros, consultas e dados de saúde, e gera PDF. Não altera nada." },
  { value: "cuidadora", label: "Anotador", explica: "Também anota, edita, cuida dos remédios e das consultas e pede o resumo com IA." },
  { value: "admin", label: "Administrador", explica: "Também exclui, usa a lixeira, edita o paciente e convida pessoas." },
];

export const nivelNaTela = (nivel: Nivel) => NIVEIS_NA_TELA.find((n) => n.value === nivel)!;

export const isNivel = (value: unknown): value is Nivel => NIVEIS_NA_TELA.some((nivel) => nivel.value === value);

/** "recebido": outra pessoa criou o paciente. "compartilhado": criado por quem vê, com mais alguém. */
export type Compartilhamento = "recebido" | "compartilhado" | null;
