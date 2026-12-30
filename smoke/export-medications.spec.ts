/**
 * As três saídas da lista de remédios, como quem só vê o paciente (o nível mais baixo), e o
 * registro na auditoria sem o nome de remédio nenhum. O acesso por nível está em access.spec.ts.
 */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { readFile } from "fs/promises";
import { login, newEmail } from "./helpers";

test("quem vê o paciente copia, envia e baixa a lista de remédios", async ({ browser }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const owner = await (await browser.newContext()).newPage();
  await login(owner, newEmail("dona-export"));
  const created = await owner.request.post("/api/patients", { data: { nome: "Paciente da Lista" } });
  const patientId = (await created.json()).id as string;
  for (const data of [
    { nome: "Remédio das Oito", dosagem: "5 mg", frequencia: "1x", reminderTimes: ["08:00"], observacoes: "em jejum" },
    { nome: "Remédio Parado", dosagem: "1 mg", frequencia: "1x" },
  ]) {
    expect((await owner.request.post("/api/medications", { data: { patientId, ...data } })).ok()).toBe(true);
  }
  await db.medication.updateMany({ where: { patientId, nome: "Remédio Parado" }, data: { ativo: false } });

  const email = newEmail("leitora-export");
  await db.patientMember.create({ data: { patientId, email, nivel: "parente", invitedById: "teste" } });
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  const page = await context.newPage();
  // Sem isto o navegador de teste não tem folha de compartilhamento para abrir.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: (data: { text: string }) => {
        (window as unknown as { shared: string }).shared = data.text;
        return Promise.resolve();
      },
    });
  });
  await login(page, email);
  await page.goto("/medications");
  await page.getByRole("button", { name: "Exportar remédios" }).click();

  const preview = page.getByTestId("previa");
  await expect(preview).toContainText("*Remédios de Paciente da Lista*");
  await expect(preview).toContainText("*08:00*\n• Remédio das Oito 5 mg (1x)", { useInnerText: true });
  await expect(preview).toContainText("Remédio das Oito: em jejum");
  await expect(preview).toContainText("Remédio Parado 1 mg (suspenso)");
  const text = (await preview.textContent())!;

  await page.getByRole("button", { name: "Copiar texto" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);

  await page.getByRole("button", { name: "Enviar pelo WhatsApp" }).click();
  expect(await page.evaluate(() => (window as unknown as { shared: string }).shared)).toBe(text);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/_remedios_\d{4}-\d{2}-\d{2}\.pdf$/);
  expect((await readFile((await file.path())!)).subarray(0, 5).toString()).toBe("%PDF-");

  const audit = await db.auditLog.findMany({ where: { entity: "medication_list", entityId: patientId } });
  expect(audit).toHaveLength(1);
  expect(audit[0].action).toBe("export");
  expect(JSON.stringify(audit)).not.toContain("Remédio");
  await db.$disconnect();
});
