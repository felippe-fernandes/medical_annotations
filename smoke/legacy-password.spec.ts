/**
 * Contas antigas guardam a senha em bcrypt ($2a$) com id UUID: o app de verdade precisa
 * continuar aceitando a mesma senha.
 */
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { ipHeaders, newEmail, signIn } from "./helpers";

const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
const id = randomUUID();
const email = newEmail("antiga");
const oldPassword = "senha-antiga-sintetica";

test.beforeAll(async () => {
  const hash = (await bcrypt.hash(oldPassword, 10)).replace(/^\$2b\$/, "$2a$");
  await db.user.create({
    data: {
      id,
      name: "",
      email,
      emailVerified: true,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: hash } },
    },
  });
  await db.patient.create({ data: { userId: id, nome: "Paciente Antigo Sintético" } });
});

test.afterAll(() => db.$disconnect());

test("conta com senha em bcrypt continua entrando e vê os próprios pacientes", async ({ page }) => {
  const wrong = await page.request.post("/api/auth/sign-in/email", {
    headers: ipHeaders(),
    data: { email, password: "senha-errada-qualquer" },
  });
  expect(wrong.status()).toBe(401);

  await signIn(page, email, oldPassword);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Paciente Antigo Sintético")).toBeVisible();
});
