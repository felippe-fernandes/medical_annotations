/**
 * Toda permissão sobre paciente passa por aqui; rotas e páginas não comparam o dono por conta própria.
 * Cada chamada diz o nível mínimo que a ação exige:
 *  parente: ver e gerar PDF
 *  cuidadora: anotar, editar, remédios e resumo com IA
 *  admin: excluir anotação, remédio ou paciente, lixeira, cópia dos dados e convites
 * Quem criou o paciente é sempre admin, e só essa pessoa exclui de vez (ownPatient).
 * As demais têm o nível do vínculo em patient_members, enquanto não forem removidas.
 */
export type Nivel = "parente" | "cuidadora" | "admin";

/** Do menor para o maior: cada nível faz também o que os anteriores fazem. */
const NIVEIS: Nivel[] = ["parente", "cuidadora", "admin"];
const suficientes = (nivel: Nivel) => NIVEIS.slice(NIVEIS.indexOf(nivel));

type Membro = { userId: string | null; nivel: Nivel; removedAt: Date | null };

/** Include de um paciente que vai para `pode`. Traz só o vínculo de quem pergunta. */
export const comAcesso = (userId: string) => ({
  members: { where: { userId, removedAt: null }, select: { userId: true, nivel: true, removedAt: true } },
});

/** Para um registro já carregado. Confere o vínculo de novo, sem depender do filtro do include. */
export const pode = (userId: string, nivel: Nivel, patient: { userId: string; members: Membro[] }) =>
  patient.userId === userId ||
  patient.members.some((m) => m.userId === userId && !m.removedAt && suficientes(nivel).includes(m.nivel));

/** A própria pessoa: quem criou o paciente, ou o vínculo dela na lista de acesso. */
export const ehDaPessoa = (userId: string, record: { userId: string | null }) => record.userId === userId;

/** Filtro dos pacientes criados pela própria pessoa, incluindo os que estão na lixeira. */
export const ownPatient = (userId: string) => ({ userId });

/** Filtro de paciente acessível, incluindo os que estão na lixeira. */
export const anyPatient = (userId: string, nivel: Nivel) => ({
  OR: [ownPatient(userId), { members: { some: { userId, removedAt: null, nivel: { in: suficientes(nivel) } } } }],
});

/**
 * Filtros de "registro ativo e acessível". Excluir só marca deletedAt no próprio
 * registro; os filhos ficam escondidos porque o filtro também olha os pais. Assim,
 * restaurar devolve exatamente o que existia antes.
 */
export const activePatient = (userId: string, nivel: Nivel) => ({ ...anyPatient(userId, nivel), deletedAt: null });

export const activeNote = (userId: string, nivel: Nivel) => ({ deletedAt: null, patient: activePatient(userId, nivel) });

export const activeHourlyNote = (userId: string, nivel: Nivel) => ({ deletedAt: null, dailyNote: activeNote(userId, nivel) });
