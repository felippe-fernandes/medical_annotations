import { expect, test } from "@playwright/test";
import { login, newEmail, signIn } from "./helpers";

const background = () => getComputedStyle(document.body).backgroundColor;
const DARK = "rgb(16, 20, 28)";
const LIGHT = "rgb(244, 245, 248)";

test("o tema escolhido acompanha a conta e já vem no HTML do servidor", async ({ browser }) => {
  const email = newEmail("tema");
  const phone = await (await browser.newContext({ colorScheme: "light" })).newPage();
  await login(phone, email);

  // Sem escolha, segue o aparelho.
  await phone.goto("/mais");
  expect(await phone.evaluate(background)).toBe(LIGHT);
  await phone.emulateMedia({ colorScheme: "dark" });
  expect(await phone.evaluate(background)).toBe(DARK);
  await phone.emulateMedia({ colorScheme: "light" });

  const saved = phone.waitForResponse((r) => r.url().endsWith("/api/preferences"));
  await phone.getByRole("radio", { name: "Escuro" }).click();
  expect((await saved).status()).toBe(200);
  expect(await phone.evaluate(background)).toBe(DARK);

  // O HTML que sai do servidor já vem escuro: não há o que piscar.
  expect(await (await phone.request.get("/dashboard")).text()).toContain('data-theme="dark"');

  // Outro aparelho, no claro: depois de entrar, abre escuro.
  const other = await (await browser.newContext({ colorScheme: "light" })).newPage();
  await signIn(other, email);
  await expect(other).toHaveURL(/\/dashboard$/);
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");

  // Outra pessoa não herda a escolha.
  const stranger = await (await browser.newContext({ colorScheme: "light" })).newPage();
  await login(stranger, newEmail("tema-outra"));
  await expect(stranger.locator("html")).not.toHaveAttribute("data-theme");

  // Saiu da conta: a tela de entrada volta a seguir o aparelho.
  await other.goto("/mais");
  await other.getByRole("button", { name: "Sair" }).first().click();
  await expect(other).toHaveURL(/\/login$/);
  await expect(other.locator("html")).not.toHaveAttribute("data-theme");
});

test("o cartão do tour fica acima da sombra do destaque", async ({ page }) => {
  await login(page, newEmail("tour"));
  await page.goto("/mais");
  await page.getByRole("button", { name: "Ver o tour de novo" }).click();
  await page.getByRole("button", { name: "Próximo" }).click();

  const layer = (selector: string) => page.locator(selector).evaluate((el) => Number(getComputedStyle(el).zIndex));
  const spotlight = "body > div.pointer-events-none[aria-hidden]";
  await expect(page.locator(spotlight)).toBeVisible();
  expect(await layer('[role="dialog"]')).toBeGreaterThan(await layer(spotlight));
});
