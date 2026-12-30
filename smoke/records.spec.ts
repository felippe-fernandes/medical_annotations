/** Registros rápidos pela tela: dois toques, aviso de número incomum, escolha dos tipos e PDF. */
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createPatient, login, newEmail } from "./helpers";

test("registrar em dois toques, escolher os tipos, apagar um engano e sair no PDF", async ({ page }) => {
  await login(page, newEmail("registros"));
  const patient = await createPatient(page, "Paciente Registros");
  await page.goto("/dashboard");

  // Um toque abre, o segundo registra.
  await page.getByRole("button", { name: "Alimentação", exact: true }).click();
  await page.getByRole("button", { name: "Comeu pouco" }).click();
  const list = page.getByTestId("registro");
  await expect(list.filter({ hasText: "Alimentação: Comeu pouco" })).toBeVisible();

  await page.getByRole("button", { name: "Pressão", exact: true }).click();
  await expect(page.getByLabel("Máxima")).toBeFocused();
  await page.getByLabel("Máxima").fill("210");
  await page.getByLabel("Mínima").fill("90");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("pouco comum");
  await page.getByRole("button", { name: "Salvar assim mesmo" }).click();
  await expect(list.filter({ hasText: "Pressão: 210 por 90 mmHg" })).toBeVisible();

  await page.getByRole("button", { name: "Banho", exact: true }).click();
  await page.getByRole("button", { name: "Registrar banho" }).click();
  await expect(list).toHaveCount(3);

  await page.goto(`/patients/${patient}`);
  const section = page.getByRole("region", { name: "Registros do dia" });
  await expect(section.getByRole("button", { name: "Temperatura" })).toHaveCount(0);
  await section.getByRole("button", { name: "Escolher" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Temperatura" }).click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await section.getByRole("button", { name: "Temperatura" }).click();
  await page.getByLabel("Temperatura (°C)").fill("365");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("de 30 a 45");
  await page.getByLabel("Temperatura (°C)").fill("36,5");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(section.getByTestId("registro")).toHaveCount(4);

  await section.getByRole("button", { name: /Apagar Banho/ }).click();
  await page.getByRole("button", { name: "Sim, apagar" }).click();
  await expect(section.getByTestId("registro")).toHaveCount(3);

  // Só com registros, o PDF já sai.
  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  const pdf = await readFile(await download.path(), "latin1");
  for (const text of ["Registros do dia", "210 por 90 mmHg", "36,5", "Comeu pouco"]) expect(pdf).toContain(text);
});
