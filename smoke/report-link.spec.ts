/** O link para o médico pela tela: gerar, abrir sem conta, ver a abertura e revogar. */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { createPatient, login, newEmail } from "./helpers";

test("o médico abre sem conta, só aquele paciente, até o link ser revogado", async ({ page, browser }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  await login(page, newEmail("link"));
  const patient = await createPatient(page, "Paciente do Link");
  const other = await createPatient(page, "Paciente Alheio");
  const today = new Date().toLocaleDateString("sv-SE");
  for (const [id, detail] of [[patient, "Dormiu bem, dado sintético"], [other, "Segredo do outro"]]) {
    expect((await page.request.post("/api/notes", { data: { patientId: id, data: today, detalhesExtras: detail } })).ok()).toBe(true);
  }

  await page.goto(`/patients/${patient}`);
  await page.getByRole("button", { name: "Link para o médico" }).click();
  await page.getByRole("button", { name: "Gerar link" }).click();
  const url = await page.getByLabel("Endereço do link").inputValue();
  expect(url).toMatch(/\/relatorio#[\w-]{43}$/);
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByTestId("link-medico")).toContainText("Ainda não foi aberto.");

  // Sem conta e sem cookie.
  const doctor = await (await browser.newContext()).newPage();
  const requested: string[] = [];
  doctor.on("request", (request) => requested.push(request.url()));
  await doctor.goto(url);
  await expect(doctor.getByRole("heading", { name: "Paciente do Link" })).toBeVisible();
  await expect(doctor.getByText("Dormiu bem, dado sintético")).toBeVisible();
  await expect(doctor.getByText("Segredo do outro")).toHaveCount(0);
  await expect(doctor.getByRole("navigation")).toHaveCount(0);
  const token = url.split("#")[1];
  expect(requested.filter((address) => address.split("#")[0].includes(token))).toEqual([]);
  const [download] = await Promise.all([doctor.waitForEvent("download"), doctor.getByRole("button", { name: "Baixar PDF" }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);

  await page.reload();
  await expect(page.getByTestId("link-medico")).toContainText("Aberto 1 vez");

  await page.getByTestId("link-medico").getByRole("button", { name: "Revogar" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Revogar" }).click();
  await expect(page.getByTestId("link-medico")).toHaveCount(0);
  await doctor.reload();
  await expect(doctor.getByRole("heading", { name: "Este link não vale mais" })).toBeVisible();
  await expect(doctor.getByText("dado sintético")).toHaveCount(0);

  // A auditoria guarda quando, e nada do conteúdo.
  const rows = await db.auditLog.findMany({ where: { entity: "report_link", userId: "sem-conta" } });
  expect(rows.map((row) => row.action)).toContain("open");

  const exported = await (await page.request.get("/api/export")).json();
  expect(exported.auditLog.filter((row: { action: string }) => row.action === "open").length).toBeGreaterThan(0);
  expect(JSON.stringify(exported)).not.toContain("tokenHash");

  // A resposta não pode ficar guardada; vencido também não abre.
  const made = await (await page.request.post("/api/report-links", { data: { patientId: patient, end: today } })).json();
  const opened = await doctor.request.post("/api/shared-report", { data: { token: made.token } });
  expect(opened.status()).toBe(200);
  expect(opened.headers()["cache-control"]).toBe("no-store");
  await db.reportLink.update({ where: { id: made.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  expect((await doctor.request.post("/api/shared-report", { data: { token: made.token } })).status()).toBe(404);
  await db.$disconnect();
});
