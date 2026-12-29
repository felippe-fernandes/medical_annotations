import type { Nivel } from "@/lib/db/scope";

/** Os níveis como aparecem na tela. Vai para o navegador, por isso fica fora de lib/db. */
export const NIVEIS_NA_TELA: { value: Nivel; label: string; explica: string }[] = [
  { value: "parente", label: "Parente", explica: "Só vê as anotações e os remédios, e gera PDF." },
  { value: "cuidadora", label: "Cuidadora", explica: "Também anota, edita, cuida dos remédios e pede o resumo com IA." },
  { value: "admin", label: "Admin", explica: "Também exclui, usa a lixeira, edita o paciente e convida pessoas." },
];

export const isNivel = (value: unknown): value is Nivel => NIVEIS_NA_TELA.some((nivel) => nivel.value === value);
