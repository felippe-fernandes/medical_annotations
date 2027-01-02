import { expect, test } from "@playwright/test";
import { createNote, createPatient, login, newEmail } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("o destaque vai no resumo, fica para a próxima vez e chega ao médico", async ({ page, browser }) => {
  await login(page, newEmail("destaque"));
  const patientId = await createPatient(page, "Paciente do Destaque");
  await createNote(page, patientId, "Dormiu bem, dado sintético", "registro sintético");
  await page.goto(`/patients/${patientId}`);

  const field = page.getByRole("textbox", { name: /O que você quer destacar/ });
  await page.getByRole("button", { name: "Resumo com IA" }).click();
  await expect(field).toHaveValue("");
  await page.getByRole("radio", { name: "Convulsões" }).click();
  await expect(field).toHaveValue("Convulsões");
  await field.fill("Convulsões à noite");
  if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/campo.png` });
  await page.getByRole("button", { name: "Gerar resumo" }).click();
  await expect(page.getByText("Destaque pedido:")).toBeVisible();
  await expect(page.getByText("Texto sintético da IA")).toBeVisible();
  if (process.env.SMOKE_SHOTS) await page.screenshot({ path: `${process.env.SMOKE_SHOTS}/resumo.png` });
  const [summary] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  expect(summary.suggestedFilename()).toMatch(/^resumo_.*\.pdf$/);

  // Próxima vez, depois de recarregar: vem do banco e continua editável.
  await page.reload();
  await page.getByRole("button", { name: "Resumo com IA" }).click();
  await expect(field).toHaveValue("Convulsões à noite");
  await page.getByRole("button", { name: "Fechar" }).click();

  await page.getByRole("button", { name: "Link para o médico" }).click();
  await expect(page.getByRole("textbox", { name: /O que o médico deve ver primeiro/ })).toHaveValue("Convulsões à noite");
  await page.getByRole("button", { name: "Gerar link" }).click();
  const url = await page.getByLabel("Endereço do link").inputValue();

  const doctor = await (await browser.newContext()).newPage();
  await doctor.goto(url);
  await expect(doctor.getByText("Destaque pedido: Convulsões à noite")).toBeVisible();
  const [report] = await Promise.all([doctor.waitForEvent("download"), doctor.getByRole("button", { name: "Baixar PDF" }).click()]);
  expect(report.suggestedFilename()).toMatch(/\.pdf$/);
  await doctor.context().close();
});
