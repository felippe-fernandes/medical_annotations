import { defineConfig, devices } from "@playwright/test";

/**
 * Teste de fumaça de ponta a ponta: build de produção, Postgres DESCARTÁVEL na própria
 * máquina Better Auth de verdade e e-mail falso. Ele grava dados, por isso só aceita banco em localhost.
 */
const database = process.env.SMOKE_DATABASE_URL ?? "";
const host = database ? new URL(database).hostname : "";
if (!["localhost", "127.0.0.1"].includes(host)) {
  throw new Error("SMOKE_DATABASE_URL precisa apontar para um Postgres local e descartável.");
}

const withObservability = !process.env.SMOKE_SEM_OBSERVABILIDADE;

const env = {
  DATABASE_URL: database,
  DIRECT_URL: database,
  BETTER_AUTH_SECRET: "smoke-secret-smoke-secret-smoke-secret",
  BETTER_AUTH_URL: "http://localhost:3100",
  RESEND_API_KEY: "smoke-resend-key",
  RESEND_API_URL: "http://localhost:54999",
  EMAIL_FROM: "Medical Notes <nao-responda@exemplo.test>",
  NEXT_TELEMETRY_DISABLED: "1",
  // PostHog, Sentry e Groq falsos (smoke/fake-services.mjs). SMOKE_SEM_OBSERVABILIDADE=1
  // roda o app sem nenhuma chave, para provar que ele funciona igual.
  GROQ_API_KEY: "smoke-groq-key",
  GROQ_BASE_URL: "http://localhost:54999",
  PLATFORM_OWNER_EMAIL: "dono-da-plataforma@exemplo.test",
  GROQ_VISION_MODEL: "smoke-vision",
  // R2 falso, no mesmo serviço. Chaves inventadas.
  R2_ENDPOINT: "http://localhost:54999/r2",
  R2_ACCOUNT_ID: "",
  R2_ACCESS_KEY_ID: "smoke-access-key",
  R2_SECRET_ACCESS_KEY: "smoke-secret-key",
  R2_BUCKET: "exames-teste",
  NEXT_PUBLIC_POSTHOG_KEY: withObservability ? "phc_smoke" : "",
  NEXT_PUBLIC_POSTHOG_HOST: withObservability ? "http://localhost:54999" : "",
  NEXT_PUBLIC_SENTRY_DSN: withObservability ? "http://smoke@localhost:54999/1" : "",
  SENTRY_AUTH_TOKEN: "",
  // localhost não é produção: o teste usa o interruptor, o mesmo do teste pontual em Preview.
  NEXT_PUBLIC_APP_ENV: "",
  NEXT_PUBLIC_POSTHOG_TESTE: "1",
};

export default defineConfig({
  testDir: "./smoke",
  workers: 1,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:3100",
    trace: "off",
    launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined },
  },
  webServer: [
    { command: "node smoke/fake-services.mjs", url: "http://localhost:54999/health", reuseExistingServer: false },
    {
      command: "npx prisma migrate deploy && npm run build && npx next start -p 3100",
      url: "http://localhost:3100/login",
      reuseExistingServer: false,
      timeout: 300_000,
      env,
    },
  ],
});
