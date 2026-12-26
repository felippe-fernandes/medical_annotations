import { expect, type Page } from "@playwright/test";

/** Usuário novo a cada execução: os testes nunca dependem de limpar o banco. */
export const newEmail = (name: string) => `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemplo.test`;

export async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Senha").fill("senha-sintetica");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/patients$/);
}

export async function createPatient(page: Page, name: string) {
  await page.goto("/patients/new");
  await page.getByLabel("Nome *").fill(name);
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return page.url().split("/").pop() as string;
}

export async function createNote(page: Page, patientId: string, details: string, hourly: string) {
  await page.goto(`/patients/${patientId}/notes/new`);
  await page.getByPlaceholder("Descrição do registro...").fill(hourly);
  await page.getByRole("button", { name: "Adicionar Registro" }).click();
  await page.getByPlaceholder("Observações adicionais...").fill(details);
  await page.getByRole("button", { name: "Criar Anotação" }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${patientId}/notes/(?!new)[a-z0-9]+$`));
  await expect(page.getByText(hourly)).toBeVisible();
  return page.url().split("/").pop() as string;
}

export async function createMedication(page: Page, patientId: string, name: string) {
  await page.goto(`/patients/${patientId}`);
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByPlaceholder("Ex: Paracetamol").fill(name);
  await page.getByPlaceholder("Ex: 500mg").fill("10mg");
  await page.getByPlaceholder("Ex: 8 em 8 horas").fill("1x ao dia");
  await page.locator("form").getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}
