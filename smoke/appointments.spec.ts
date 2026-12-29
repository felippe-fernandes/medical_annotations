/** Consultas pela tela: marcar, ver no Início, editar, cancelar, reabrir e marcar como realizada. */
import { expect, test } from "@playwright/test";
import { createPatient, login, newEmail } from "./helpers";

const day = (ahead: number) => new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10).split("-").reverse().join("/");

test("marcar, mudar, cancelar e realizar uma consulta", async ({ page }) => {
  await login(page, newEmail("agenda"));
  const patient = await createPatient(page, "Paciente Agenda");

  await page.getByRole("button", { name: "Marcar consulta" }).click();
  await page.getByLabel("Data", { exact: true }).fill(day(10));
  await page.getByLabel("Hora").fill("14:00");
  await page.getByLabel("Especialidade").fill("Neurologia");
  await page.getByRole("button", { name: "Salvar consulta" }).click();
  const card = page.getByTestId("consulta");
  await expect(card).toContainText("Próxima consulta");
  await expect(card).toContainText("às 14:00");

  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Consulta .* às 14:00/ })).toContainText("Neurologia");

  await page.goto(`/patients/${patient}`);
  await card.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Hora").fill("15:30");
  await page.getByRole("button", { name: "Salvar consulta" }).click();
  await expect(card).toContainText("às 15:30");
  await card.getByRole("button", { name: "Histórico" }).click();
  await expect(page.getByRole("dialog")).toContainText("Hora: 14:00 → 15:30");
  await page.getByRole("button", { name: "Fechar" }).click();

  await card.getByRole("button", { name: "Cancelar consulta" }).click();
  await page.getByRole("button", { name: "Sim, cancelar a consulta" }).click();
  await expect(page.getByText("Nenhuma consulta marcada.")).toBeVisible();
  await page.getByText("Anteriores e canceladas (1)").click();
  await expect(card).toContainText("Cancelada");
  await card.getByRole("button", { name: "Reabrir" }).click();
  await expect(card).toContainText("Próxima consulta");

  // Realizada só aparece a partir do dia.
  await expect(card.getByRole("button", { name: "Marcar como realizada" })).toHaveCount(0);
  await card.getByRole("button", { name: "Editar" }).click();
  await page.getByLabel("Data", { exact: true }).fill(day(-2));
  await page.getByRole("button", { name: "Salvar consulta" }).click();
  await page.getByText(/Anteriores e canceladas/).click();
  await expect(card).toContainText("Falta dizer se aconteceu");
  await card.getByRole("button", { name: "Marcar como realizada" }).click();
  await expect(card).toContainText("Realizada");
});
