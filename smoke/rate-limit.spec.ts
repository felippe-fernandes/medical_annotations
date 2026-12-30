/**
 * O limite de tentativas no banco de verdade: conta junto, recusa acima do máximo e, com o
 * contador quebrado, deixa quem tem a senha certa entrar.
 */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { login, newEmail, PASSWORD } from "./helpers";

test("o limite vale sob concorrência e a falha dele não tranca o login", async ({ page, request, baseURL }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const email = newEmail("limite");
  await login(page, email);

  const signIn = (ip: string, password: string) =>
    request.post("/api/auth/sign-in/email", {
      headers: { origin: baseURL!, "x-forwarded-for": ip },
      data: { email, password },
    });

  // 12 ao mesmo tempo, do mesmo endereço: passam exatamente os 5 da regra.
  const statuses = await Promise.all(Array.from({ length: 12 }, () => signIn("10.9.9.1", "senha-errada").then((r) => r.status())));
  expect(statuses.filter((s) => s === 401)).toHaveLength(5);
  expect(statuses.filter((s) => s === 429)).toHaveLength(7);
  const [row] = await db.rateLimit.findMany({ where: { key: { contains: "10.9.9.1" } } });
  expect(row.count).toBe(6);

  // Outro endereço não herda o bloqueio.
  expect((await signIn("10.9.9.2", PASSWORD)).status()).toBe(200);

  await db.$executeRawUnsafe("ALTER TABLE rate_limit RENAME TO rate_limit_fora");
  try {
    expect((await signIn("10.9.9.3", PASSWORD)).status()).toBe(200);
  } finally {
    await db.$executeRawUnsafe("ALTER TABLE rate_limit_fora RENAME TO rate_limit");
    await db.$disconnect();
  }
});
