import { expect, test } from "@playwright/test";
import { createMedication, createNote, createPatient, login, newEmail } from "./helpers";

test("fluxo principal: login, paciente, anotação, registro por hora e medicamento", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await login(page, newEmail("fluxo"));
  const patientId = await createPatient(page, "Paciente Sintético");
  await createNote(page, patientId, "detalhe sintético", "registro das oito");
  await createMedication(page, patientId, "Medicamento Sintético");

  await page.goto("/patients");
  await expect(page.getByText("1 anotação")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("Paciente Sintético").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("um usuário não enxerga o paciente do outro", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await login(owner, newEmail("dono"));
  const patientId = await createPatient(owner, "Paciente do Dono");

  const other = await (await browser.newContext()).newPage();
  await login(other, newEmail("outro"));
  await expect(other.getByText("Paciente do Dono")).toHaveCount(0);
  const response = await other.request.get(`/api/patients/${patientId}`);
  expect(response.status()).toBe(404);
});
