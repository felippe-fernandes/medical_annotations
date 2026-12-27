/**
 * Quando o PostHog pode enviar. Há um projeto só, o de produção, então a regra é fechada:
 * sem prova de que é produção, nada é baixado nem enviado. `NODE_ENV` não prova nada,
 * porque o build de Preview também é "production".
 */
export const PRODUCTION_HOSTS = ["medical-notes.felippefernandes.com"];

export interface PosthogEnv {
  key?: string;
  appEnv?: string;
  teste?: string;
  vercelEnv?: string;
}

export interface PosthogMode {
  ambiente: "production" | "preview" | "local";
  /** Envio ligado à mão fora de produção: nunca leva o id real de ninguém. */
  teste: boolean;
}

export function posthogMode(env: PosthogEnv, host: string | null | undefined): PosthogMode | null {
  if (!env.key) return null;
  const hostname = (host ?? "").toLowerCase().replace(/:\d+$/, "");

  if (env.appEnv === "production") {
    return PRODUCTION_HOSTS.includes(hostname) ? { ambiente: "production", teste: false } : null;
  }
  if (env.teste === "1" && env.vercelEnv !== "production") {
    return { ambiente: env.vercelEnv === "preview" ? "preview" : "local", teste: true };
  }
  return null;
}

/** Referências escritas por extenso para o Next embutir os valores no navegador. */
export const posthogEnv = (): PosthogEnv => ({
  key: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  appEnv: process.env.NEXT_PUBLIC_APP_ENV,
  teste: process.env.NEXT_PUBLIC_POSTHOG_TESTE,
  vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV,
});
