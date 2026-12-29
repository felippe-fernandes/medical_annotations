/**
 * Toda permissão sobre paciente passa por aqui; rotas e páginas não comparam o dono por conta própria.
 * Cada chamada diz o nível mínimo que a ação exige:
 *  parente: ver e gerar PDF
 *  cuidadora: anotar, editar, remédios e resumo com IA
 *  admin: excluir anotação, remédio ou paciente, lixeira, cópia dos dados e convites
 * Hoje só quem criou o paciente tem acesso, e como admin: o nível ainda não muda o resultado.
 */
export type Nivel = "parente" | "cuidadora" | "admin";

/** Para um registro já carregado. */
export const pode = (userId: string, _nivel: Nivel, patient: { userId: string }) => patient.userId === userId;

/** Filtro de paciente acessível, incluindo os que estão na lixeira. */
export const anyPatient = (userId: string, _nivel: Nivel) => ({ userId });

/**
 * Filtros de "registro ativo e acessível". Excluir só marca deletedAt no próprio
 * registro; os filhos ficam escondidos porque o filtro também olha os pais. Assim,
 * restaurar devolve exatamente o que existia antes.
 */
export const activePatient = (userId: string, nivel: Nivel) => ({ ...anyPatient(userId, nivel), deletedAt: null });

export const activeNote = (userId: string, nivel: Nivel) => ({ deletedAt: null, patient: activePatient(userId, nivel) });

export const activeHourlyNote = (userId: string, nivel: Nivel) => ({ deletedAt: null, dailyNote: activeNote(userId, nivel) });
