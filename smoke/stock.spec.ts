/** Remédio acabando pela tela: informar a quantidade, ver o aviso, repor e mudar o horário. */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { createPatient, login, newEmail } from "./helpers";

test("informar a quantidade, ver o aviso nos dois lugares e repor sem perder o histórico", async ({ page }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  await login(page, newEmail("acabando"));
  const patient = await createPatient(page, "Paciente Estoque");
  const created = await page.request.post("/api/medications", {
    data: { patientId: patient, nome: "Remédio Contado", dosagem: "5 mg", frequencia: "2x", reminderTimes: ["08:00", "20:00"] },
  });
  const { id } = await created.json();
  const alert = page.getByTestId("acabando");

  // Sem quantidade, nenhum aviso.
  await page.goto(`/patients/${patient}`);
  await expect(page.getByRole("button", { name: "Quantidade" })).toBeVisible();
  await expect(alert).toHaveCount(0);

  await page.getByRole("button", { name: "Quantidade" }).click();
  await page.getByLabel("Quantos há agora?").fill("6");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(alert).toContainText("dá para mais 3 dias");

  await page.goto("/dashboard");
  await expect(alert).toContainText("Remédio Contado");
  await alert.getByRole("button", { name: /Informar quantidade/ }).click();
  await page.getByLabel("Quantos há agora?").fill("60");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(alert).toHaveCount(0);

  // Um horário a mais: a conta fecha com o que havia e segue com os horários novos.
  expect((await page.request.put(`/api/medications/${id}`, { data: { reminderTimes: ["08:00", "14:00", "20:00"] } })).ok()).toBe(true);
  const entries = await db.medicationStock.findMany({ where: { medicationId: id }, orderBy: { at: "asc" } });
  expect(entries.map((e) => [e.quantity, e.informed])).toEqual([[6, true], [60, true], [60, false]]);
  await db.$disconnect();
});
