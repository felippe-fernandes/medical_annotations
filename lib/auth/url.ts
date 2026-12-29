/**
 * Endereço do app para o Better Auth. Em Preview o endereço muda a cada deploy, então
 * sem BETTER_AUTH_URL valem as variáveis que a própria Vercel define.
 */
export function authUrls(env: Record<string, string | undefined>) {
  const vercel = [env.VERCEL_BRANCH_URL, env.VERCEL_URL]
    .filter(Boolean)
    .map((host) => `https://${host}`);
  const preview = env.VERCEL_ENV === "preview";

  return {
    baseURL: env.BETTER_AUTH_URL || (preview ? vercel[0] : undefined),
    trustedOrigins: preview ? vercel : [],
  };
}
