import { prisma } from "@/lib/prisma";

/**
 * Liga à conta os convites feitos para o e-mail dela. Só com o endereço confirmado: senão,
 * criar uma conta com o e-mail de outra pessoa daria acesso ao paciente.
 */
export async function linkInvites(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } });
  if (!user?.emailVerified) return;
  await prisma.patientMember.updateMany({
    where: { email: user.email.toLowerCase(), userId: null, removedAt: null },
    data: { userId, acceptedAt: new Date() },
  });
}
