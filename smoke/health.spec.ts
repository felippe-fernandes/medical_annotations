/** Saúde e contatos pela tela: preencher, ver o aviso de alergia, sair no PDF e apagar. */
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createNote, createPatient, login, newEmail } from "./helpers";

test("preencher saúde e contatos, ver a alergia em destaque e no PDF", async ({ page }) => {
  await login(page, newEmail("saude"));
  const patient = await createPatient(page, "Paciente Saúde");
  await createNote(page, patient, "dia tranquilo", "tomou café");
  await page.goto(`/patients/${patient}`);
  await expect(page.getByTestId("alergias")).toHaveCount(0);

  const section = page.getByRole("region", { name: "Saúde e contatos" });
  await section.getByRole("button", { name: "Adicionar" }).click();
  await page.getByLabel("Alergias").fill("Dipirona");
  await page.getByLabel("Condições de saúde").fill("Hipertensão");
  await page.getByLabel("Contato de emergência: nome").fill("João");
  await page.getByLabel("Contato de emergência: telefone").fill("123");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("dialog")).toContainText("Telefone: informe o número com DDD");
  await page.getByLabel("Contato de emergência: telefone").fill("(11) 98888-7777");
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByTestId("alergias")).toContainText("Dipirona");
  await expect(section).toContainText("Hipertensão");
  await expect(section.getByRole("link", { name: /Ligar/ })).toHaveAttribute("href", "tel:11988887777");

  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  const pdf = await readFile(await download.path(), "latin1");
  for (const text of ["Dipirona", "Hipertensão", "98888-7777"]) expect(pdf).toContain(text);

  await section.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Alergias").fill("");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByTestId("alergias")).toHaveCount(0);
});
