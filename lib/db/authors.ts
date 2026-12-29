import { prisma } from "@/lib/prisma";

/**
 * Nomes para o "Anotado por". Vazio quando o paciente nunca foi dividido com ninguém:
 * aí a resposta seria sempre a própria pessoa. Quem ainda não informou o nome fica de fora.
 */
export async function authorNames(patientId: string, ids: (string | null)[]): Promise<Map<string, string>> {
  const shared = await prisma.patientMember.count({ where: { patientId, userId: { not: null } } });
  if (!shared) return new Map();

  const users = await prisma.user.findMany({
    where: { id: { in: ids.filter((id): id is string => !!id) } },
    select: { id: true, name: true },
  });
  return new Map(users.filter((user) => user.name).map((user) => [user.id, user.name]));
}

/**
 * Quem assina, para quem está vendo: nada no que a própria pessoa escreveu nem no que é anterior ao
 * registro de autor. Quem não informou o nome aparece como "outra pessoa".
 */
export const signature = (viewerId: string, authorId: string | null, names: Map<string, string>) =>
  authorId && authorId !== viewerId ? (names.get(authorId) ?? "outra pessoa") : undefined;
