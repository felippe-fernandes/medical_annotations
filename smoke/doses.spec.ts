/** Lembrete com dois cuidadores: um marca, o outro com a tela velha é avisado e nada é gravado de novo. */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { createPatient, login, newEmail } from "./helpers";

test("marcar, avisar o segundo cuidador e desfazer", async ({ browser }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const newPage = async () => (await browser.newContext()).newPage();

  const owner = await newPage();
  await login(owner, newEmail("dose-dona"));
  await owner.getByLabel("Seu nome").fill("Marta");
  await owner.getByRole("button", { name: "Salvar nome" }).click();
  await expect(owner.getByLabel("Seu nome")).toHaveCount(0);
  const patient = await createPatient(owner, "Paciente Dose");

  // O lembrete se cadastra pela tela.
  await owner.getByRole("button", { name: "Adicionar medicamento" }).click();
  await owner.getByLabel("Nome do medicamento").fill("Remédio Sintético");
  await owner.getByLabel("Dosagem").fill("5 mg");
  await owner.getByLabel("Frequência").fill("1x ao dia");
  await owner.getByRole("button", { name: "Adicionar horário" }).click();
  await owner.getByLabel("Horário 1").fill("00:00");
  await owner.getByRole("button", { name: "Salvar medicamento" }).click();
  await expect(owner.getByText("Lembrete: 00:00")).toBeVisible();
  await expect(owner.getByTestId("dose")).toContainText("Pendente, passou do horário");

  const email = newEmail("dose-cuidadora");
  await db.patientMember.create({ data: { patientId: patient, email, nivel: "cuidadora", invitedById: "teste" } });
  const other = await newPage();
  await login(other, email);
  await other.goto(`/patients/${patient}`);
  const stale = other.getByTestId("dose");
  await expect(stale).toContainText("Pendente");

  await owner.goto("/dashboard");
  await owner.getByRole("button", { name: /Marcar como dado/ }).click();
  await expect(owner.getByTestId("dose")).toContainText("Você deu · marcado às");

  // A tela da outra pessoa ainda mostra pendente: ao tocar, ela é avisada.
  await stale.getByRole("button", { name: /Marcar como dado/ }).click();
  await expect(other.getByText(/Marta já marcou esta dose às .* Nada foi registrado de novo\./)).toBeVisible();
  await expect(stale).toContainText("Marta deu · marcado às");
  expect(await db.medicationDose.count({ where: { medication: { patientId: patient } } })).toBe(1);

  await stale.getByRole("button", { name: /Desfazer/ }).click();
  await other.getByRole("button", { name: "Sim, desfazer" }).click();
  await expect(stale).toContainText("Pendente");
  // Desfazer não apaga a linha.
  expect(await db.medicationDose.findMany({ where: { medication: { patientId: patient } }, select: { active: true } })).toEqual([
    { active: null },
  ]);
  await db.$disconnect();
});
