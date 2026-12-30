import { activePatient } from "@/lib/db/scope";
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
