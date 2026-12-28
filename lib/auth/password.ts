import { hashPassword, verifyPassword } from "better-auth/crypto";
import bcrypt from "bcryptjs";

/**
 * Contas importadas do Supabase guardam hash bcrypt ($2a$, $2b$ ou $2y$), que continua
 * valendo para a mesma senha. Senhas novas usam o algoritmo padrão do Better Auth.
 */
export async function verifyAnyPassword({ hash, password }: { hash: string; password: string }) {
  if (/^\$2[aby]\$/.test(hash)) return bcrypt.compare(password, hash);
  return verifyPassword({ hash, password });
}

export { hashPassword };
