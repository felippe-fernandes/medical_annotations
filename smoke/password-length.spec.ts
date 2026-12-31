/**
 * Senha nova pede 8 caracteres no servidor, sem passar pela tela. Quem já tem senha menor
 * continua entrando.
 */
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
import { ipHeaders, mailedLink, newEmail, register, signIn } from "./helpers";

const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
test.afterAll(() => db.$disconnect());

test("cadastro: o servidor recusa 7 e aceita 8", async ({ request }) => {
  const signUp = (password: string) =>
    request.post("/api/auth/sign-up/email", {
      headers: ipHeaders(),
      data: { email: newEmail("tamanho"), password, name: "Pessoa Sintética" },
    });

  const short = await signUp("1234567");
  expect(short.status()).toBe(400);
  expect((await short.json()).code).toBe("PASSWORD_TOO_SHORT");
  expect((await signUp("12345678")).status()).toBe(200);
});

test("troca: o servidor recusa 7 e aceita 8", async ({ page }) => {
  const email = newEmail("troca");
  await register(page, email);
  await page.request.post("/api/auth/request-password-reset", {
    headers: ipHeaders(),
    data: { email, redirectTo: "/reset-password" },
  });
  await expect.poll(() => mailedLink(page, email)).toContain("reset-password");
  await page.goto(await mailedLink(page, email));
  const token = new URL(page.url()).searchParams.get("token");
  const reset = (newPassword: string) =>
    page.request.post("/api/auth/reset-password", { headers: ipHeaders(), data: { newPassword, token } });

  const short = await reset("1234567");
  expect(short.status()).toBe(400);
  expect((await short.json()).code).toBe("PASSWORD_TOO_SHORT");
  expect((await reset("12345678")).status()).toBe(200);
});

for (const [kind, hash] of [
  ["bcrypt", (password: string) => bcrypt.hash(password, 10)],
  ["atual", hashPassword],
] as const) {
  test(`conta que já tem senha de 6 caracteres continua entrando (hash ${kind})`, async ({ page }) => {
    const id = randomUUID();
    const email = newEmail("curta");
    await db.user.create({
      data: {
        id,
        name: "",
        email,
        emailVerified: true,
        accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: await hash("abc123") } },
      },
    });

    await signIn(page, email, "abc123");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
}
