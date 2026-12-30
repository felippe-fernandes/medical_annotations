/** Dose de ontem até o meio-dia, lista do Início sem repetição e PDF de quem só tem consulta. */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createPatient, login, newEmail } from "./helpers";

/** Um fuso em que agora são 9h da manhã, para o teste não depender da hora em que roda. */
function morningZone() {
  let offset = 9 - new Date().getUTCHours();
  if (offset < -12) offset += 24;
  // Em "Etc/GMT" o sinal é invertido: Etc/GMT-3 é UTC+3.
  return { offset, timezoneId: `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}` };
}

test("a dose pendente de ontem continua marcável de manhã", async ({ browser }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const { offset, timezoneId } = morningZone();
  const yesterday = new Date(Date.now() + (offset - 24) * 3_600_000).toISOString().slice(0, 10);
  const page = await (await browser.newContext({ timezoneId })).newPage();
  await login(page, newEmail("ontem"));
  const patient = await createPatient(page, "Paciente Ontem");
  const created = await page.request.post("/api/medications", {
    data: { patientId: patient, nome: "Remédio Noturno", dosagem: "5 mg", frequencia: "à noite", reminderTimes: ["23:00"] },
  });
  const { id } = await created.json();
  // Cadastrado há dias: ontem às 23:00 o lembrete já existia.
  await db.medication.update({ where: { id }, data: { createdAt: new Date(Date.now() - 3 * 86_400_000) } });

  await page.goto("/dashboard");
  const late = page.getByTestId("dose").filter({ hasText: "Ontem, 23:00" });
  await expect(late).toContainText("Pendente, passou do horário");
  // Com lembrete, o remédio aparece só nas doses.
  await expect(page.getByText(/Medicamentos em uso/)).toHaveCount(0);

  await late.getByRole("button", { name: /Marcar como dado/ }).click();
  await expect(late).toContainText("Você deu · marcado às 09:");
  expect(await db.medicationDose.findMany({ where: { medicationId: id }, select: { day: true, time: true } })).toEqual([
    { day: yesterday, time: "23:00" },
  ]);
  await db.$disconnect();
});

test("paciente só com consulta gera PDF dizendo que não houve anotações", async ({ page }) => {
  await login(page, newEmail("so-consulta"));
  const patient = await createPatient(page, "Paciente Consulta");
  await expect(page.getByRole("button", { name: "Exportar PDF" })).toBeDisabled();
  const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  await page.request.post("/api/appointments", { data: { patientId: patient, date: day, time: "10:00", specialty: "Neurologia" } });

  await page.reload();
  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  const pdf = await readFile(await download.path(), "latin1");
  expect(pdf).toContain("Neurologia");
  expect(pdf).toContain("Não houve anotações no período.");
});
