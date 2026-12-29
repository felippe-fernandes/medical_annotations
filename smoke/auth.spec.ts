/**
 * Entrada no app com o Better Auth de verdade e um Postgres real.
 */
import { expect, test } from "@playwright/test";
import { ipHeaders, login, mailedLink, newEmail, PASSWORD, register, signIn } from "./helpers";

test("cadastro pela tela: só entra depois de confirmar o e-mail", async ({ page }) => {
  const email = newEmail("cadastro");
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ipHeaders()["x-forwarded-for"] });
  await page.goto("/register");
  await page.getByLabel("Seu nome").fill("Pessoa Sintética");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirmar Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Criar Conta" }).click();
  await expect(page.getByText("Conta criada com sucesso!").first()).toBeVisible();

  await signIn(page, email);
  await expect(page.getByText(/confirme seu e-mail/i)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto(await mailedLink(page, email));
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("a sessão continua ao recarregar e acaba ao sair", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, newEmail("sessao"));

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);

  // No celular, sair fica em "Mais".
  await page.getByRole("link", { name: "Mais" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/patients")).status()).toBe(401);
});

test("rota protegida sem sessão vai para o login", async ({ page }) => {
  for (const path of ["/dashboard", "/patients", "/patients/new", "/lixeira", "/patients/qualquer-id"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
});

test("senha errada não entra", async ({ page }) => {
  const email = newEmail("errada");
  await register(page, email);

  await signIn(page, email, "senha-errada");

  await expect(page.getByText(/^E-mail ou senha incorretos/)).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("redefinir a senha pelo e-mail encerra as sessões e troca a senha", async ({ browser, page }) => {
  const email = newEmail("reset");
  await login(page, email);

  const other = await (await browser.newContext()).newPage();
  await other.context().setExtraHTTPHeaders({ "x-forwarded-for": ipHeaders()["x-forwarded-for"] });
  await other.goto("/login");
  await other.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(other.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
  await other.getByLabel("E-mail").fill(email);
  await other.getByRole("button", { name: "Enviar link" }).click();
  await expect(other.getByRole("status")).toContainText("Se existir uma conta");

  await other.goto(await mailedLink(other, email));
  await other.getByLabel("Nova senha", { exact: true }).fill("outra-senha-sintetica");
  await other.getByLabel("Confirmar nova senha").fill("outra-senha-sintetica");
  await other.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(other).toHaveURL(/\/login$/);

  expect((await page.request.get("/api/patients")).status()).toBe(401);
  await signIn(other, email);
  await expect(other.getByText(/^E-mail ou senha incorretos/)).toBeVisible();
  await signIn(other, email, "outra-senha-sintetica");
  await expect(other).toHaveURL(/\/dashboard$/);
});

test("muitas tentativas do mesmo lugar são barradas", async ({ request }) => {
  const headers = ipHeaders();
  const attempt = () =>
    request.post("/api/auth/sign-in/email", { headers, data: { email: newEmail("forca"), password: "x".repeat(8) } });

  const statuses: number[] = [];
  for (let i = 0; i < 7; i++) statuses.push((await attempt()).status());

  expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
  expect(statuses.at(-1)).toBe(429);
});
