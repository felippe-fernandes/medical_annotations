/** A página Ambiente existe só para o dono; para os demais é um 404 e não há item no menu. */
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { login, newEmail, register, signIn } from "./helpers";

const OWNER = "dono-da-plataforma@exemplo.test";
const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });

test.afterAll(() => db.$disconnect());

test("quem não é o dono recebe 404 e não vê o item", async ({ page, request }) => {
  expect((await request.get("/admin/ambiente")).status()).toBe(404);

  await login(page, newEmail("comum"));
  const response = await page.goto("/admin/ambiente");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("DATABASE_URL")).toHaveCount(0);
  await page.goto("/mais");
  await expect(page.getByRole("link", { name: /Ambiente/ })).toHaveCount(0);
});

test("o dono vê o banco, as variáveis por nome e as contagens, sem valor nenhum", async ({ page }) => {
  // O endereço é fixo: num banco reaproveitado a conta já existe.
  if (!(await db.user.findUnique({ where: { email: OWNER } }))) await register(page, OWNER);
  await signIn(page, OWNER);
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/mais");
  await page.getByRole("link", { name: /Ambiente/ }).click();
  await expect(page.getByRole("heading", { name: "Ambiente", level: 1 })).toBeVisible();
  await expect(page.getByText("Todas as tabelas e colunas que o código usa existem.")).toBeVisible();
  await expect(page.getByText("Servidor: localhost")).toBeVisible();
  await expect(page.getByText("DATABASE_URL")).toBeVisible();

  // Recarrega: depois de navegar, o documento ainda guarda os dados da tela anterior (com o e-mail).
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ambiente", level: 1 })).toBeVisible();
  const html = await page.content();
  for (const secret of ["postgresql://", process.env.SMOKE_DATABASE_URL as string, "smoke-vision", OWNER]) {
    expect(html).not.toContain(secret);
  }
});
