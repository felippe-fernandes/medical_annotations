import { activePatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { createHash, randomBytes } from "node:crypto";

/** Na auditoria, quem abre o link não tem conta. */
export const WITHOUT_ACCOUNT = "sem-conta";

export const newToken = () => randomBytes(32).toString("base64url");
/** O banco guarda só isto: quem lê o banco não consegue abrir o link. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Os links que a pessoa pode ver e revogar: os dela, se ainda anota; todos, se é admin. */
export const manageableLinks = (userId: string) => ({
  OR: [
    { createdById: userId, patient: activePatient(userId, "cuidadora") },
    { patient: activePatient(userId, "admin") },
  ],
});

/**
 * O link e o paciente que um token abre hoje, ou nulo se venceu, foi revogado ou não existe.
 * Quem criou precisa continuar podendo anotar, e o paciente, fora da lixeira.
 */
export async function openLink(token: unknown) {
  if (typeof token !== "string" || !token || token.length > 100) return null;
  const link = await prisma.reportLink.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!link || link.revokedAt || link.expiresAt <= new Date()) return null;
  const patient = await prisma.patient.findFirst({
    where: { id: link.patientId, ...activePatient(link.createdById, "cuidadora") },
  });
  return patient && { link, patient };
}
