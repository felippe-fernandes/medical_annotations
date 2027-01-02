/**
 * Trava de dados: um deploy de Preview só conversa com o banco declarado em
 * PREVIEW_DATABASE_HOST. Sem essa variável, ou com outro host, nenhuma query sai.
 *
 * Existe porque a Vercel aplica por padrão a mesma DATABASE_URL a Production e
 * Preview, e um ambiente de teste nunca deve alcançar o banco do outro.
 */

/** Host que não existe: a query falha com o motivo escrito no próprio nome. */
export const BLOCKED_DATABASE_URL =
  "postgresql://blocked:blocked@preview-sem-PREVIEW_DATABASE_HOST.invalid:5432/blocked";

/** O Neon usa o mesmo nome com e sem `-pooler`. */
const normalize = (host: string) => host.trim().toLowerCase().replace("-pooler.", ".");

function hostOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return normalize(new URL(url).hostname);
  } catch {
    return null;
  }
}

export function previewDatabaseIsAllowed(env: Record<string, string | undefined>): boolean {
  if (env.VERCEL_ENV !== "preview") return true;
  const allowed = env.PREVIEW_DATABASE_HOST ? normalize(env.PREVIEW_DATABASE_HOST) : null;
  return allowed !== null && hostOf(env.DATABASE_URL) === allowed;
}
