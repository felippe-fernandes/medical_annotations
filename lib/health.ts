/** Informações de saúde e contatos do paciente, todas opcionais. O servidor e o navegador usam. */
export const HEALTH_FIELDS = [
  { key: "alergias", label: "Alergias", max: 500, long: true, placeholder: "Ex: dipirona, frutos do mar" },
  { key: "condicoes", label: "Condições de saúde", max: 1000, long: true, placeholder: "Ex: hipertensão, diabetes" },
  { key: "medicoReferencia", label: "Médico de referência", max: 160, long: false, placeholder: "Ex: Dra. Ana, geriatra" },
  { key: "contatoNome", label: "Contato de emergência: nome", max: 120, long: false, placeholder: "Ex: João Souza" },
  { key: "contatoRelacao", label: "Contato de emergência: relação", max: 60, long: false, placeholder: "Ex: filho" },
  { key: "contatoTelefone", label: "Contato de emergência: telefone", max: 30, long: false, placeholder: "Ex: (11) 98888-7777" },
] as const;

export type HealthKey = (typeof HEALTH_FIELDS)[number]["key"];
export type HealthInfo = Record<HealthKey, string | null>;

export const pickHealth = (source: Partial<HealthInfo>): HealthInfo =>
  Object.fromEntries(HEALTH_FIELDS.map(({ key }) => [key, source[key] ?? null])) as HealthInfo;

export const hasHealth = (info: HealthInfo) => HEALTH_FIELDS.some(({ key }) => info[key]);

/** Os campos conferidos, ou a frase que explica o que está errado. Vazio apaga o campo. */
export function parseHealth(body: unknown): HealthInfo | string {
  const input = (body ?? {}) as Record<string, unknown>;
  const info = pickHealth({});
  for (const { key, label, max } of HEALTH_FIELDS) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "string") return `${label}: texto inválido.`;
    const text = value.trim();
    if (text.length > max) return `${label}: no máximo ${max} letras.`;
    info[key] = text || null;
  }
  const phone = info.contatoTelefone;
  if (phone && (!/^[\d\s()+.-]+$/.test(phone) || phone.replace(/\D/g, "").length < 8)) {
    return "Telefone: informe o número com DDD, só com números.";
  }
  return info;
}

/** "João Souza (filho), (11) 98888-7777", só com o que foi informado. */
export function emergencyContact({ contatoNome, contatoRelacao, contatoTelefone }: HealthInfo) {
  const who = contatoNome && contatoRelacao ? `${contatoNome} (${contatoRelacao})` : (contatoNome ?? contatoRelacao);
  return [who, contatoTelefone].filter(Boolean).join(", ");
}

/** O que foi preenchido, como o relatório mostra. */
export const healthRows = (info: HealthInfo): [string, string][] =>
  (
    [
      ["Alergias", info.alergias],
      ["Condições de saúde", info.condicoes],
      ["Médico de referência", info.medicoReferencia],
      ["Contato de emergência", emergencyContact(info)],
    ] as const
  ).flatMap(([label, value]) => (value ? [[label, value] as [string, string]] : []));
