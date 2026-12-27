import { defineConfig, devices } from "@playwright/test";

/**
 * Teste de fumaça de ponta a ponta: build de produção, Postgres DESCARTÁVEL na própria
 * máquina e auth falso. Ele grava dados, por isso só aceita banco em localhost.
 */
const database = process.env.SMOKE_DATABASE_URL ?? "";
const host = database ? new URL(database).hostname : "";
if (!["localhost", "127.0.0.1"].includes(host)) {
  throw new Error("SMOKE_DATABASE_URL precisa apontar para um Postgres local e descartável.");
}

const env = {
  DATABASE_URL: database,
  DIRECT_URL: database,
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "smoke-anon-key",
  NEXT_TELEMETRY_DISABLED: "1",
  GROQ_API_KEY: "",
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
    { command: "node smoke/fake-supabase.mjs", url: "http://localhost:54321/health", reuseExistingServer: false },
    {
      command: "npx prisma migrate deploy && npm run build && npx next start -p 3100",
      url: "http://localhost:3100/login",
      reuseExistingServer: false,
      timeout: 300_000,
      env,
    },
  ],
});
