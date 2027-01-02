/**
 * Exames de ponta a ponta com o R2 e a IA falsos: envio, recusa do que não é foto nem PDF, IA
 * que só propõe, valor inventado que não passa, inclusão no link só do que foi marcado, e
 * exclusão que apaga o arquivo. O acesso por nível está em access.spec.ts.
 */
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { jsPDF } from "jspdf";
import { createPatient, examForm, login, newEmail, PNG } from "./helpers";

const R2 = "http://localhost:54999";

const examPdf = () => {
  const doc = new jsPDF();
  doc.text("Laboratorio Sintetico", 20, 20);
  doc.text("Hemoglobina ....: 13,5 g/dL   Referencia: 12,0 a 16,0", 20, 30);
  doc.text("Glicose: amostra insuficiente", 20, 40);
  return Buffer.from(doc.output("arraybuffer"));
};

test("o exame é enviado, lido só como proposta, confirmado, incluído no link e apagado", async ({ browser }) => {
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const page = await (await browser.newContext()).newPage();
  await login(page, newEmail("exames"));
  const patientId = await createPatient(page, "Paciente do Exame");
  await expect(page.getByText("Nenhum exame enviado.")).toBeVisible();

  // Pelo conteúdo: um texto com nome de imagem não entra.
  const fake = await page.request.post("/api/exams", { multipart: examForm(patientId, "Falso", Buffer.from("<html></html>")) });
  expect(fake.status()).toBe(415);
  const huge = await page.request.post("/api/exams", {
    multipart: examForm(patientId, "Grande", Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])),
  });
  expect(huge.status()).toBe(413);

  await page.getByRole("button", { name: "Enviar exame" }).click();
  await page.getByLabel("Arquivo (foto ou PDF)").setInputFiles({ name: "laudo.pdf", mimeType: "application/pdf", buffer: examPdf() });
  await page.getByLabel("Que exame é").fill("Hemograma");
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  const hemogram = page.getByTestId("exame").filter({ hasText: "Hemograma" });
  await expect(hemogram).toContainText("PDF. Enviado por você.");

  // Uma foto passa pela redução no navegador e sai em JPG.
  await page.getByRole("button", { name: "Enviar exame" }).click();
  await page.getByLabel("Arquivo (foto ou PDF)").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
  await page.getByLabel("Que exame é").fill("Raio X");
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByTestId("exame").filter({ hasText: "Raio X" })).toContainText("foto");
  expect((await db.exam.findFirstOrThrow({ where: { patientId, kind: "Raio X" } })).contentType).toBe("image/jpeg");

  // A IA propõe; a glicose inventada e a ferritina que não está no arquivo não passam.
  await hemogram.getByRole("button", { name: "Valores" }).click();
  await page.getByRole("button", { name: "Ler com IA" }).click();
  await expect(page.getByText("Proposta da IA")).toBeVisible();
  const rows = page.getByTestId("valor");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).getByLabel("Valor")).toHaveValue("13,5");
  await expect(rows.nth(1).getByLabel("Item")).toHaveValue("Glicose");
  await expect(rows.nth(1).getByLabel("Valor")).toHaveValue("");
  const stored = () => db.exam.findFirstOrThrow({ where: { patientId, kind: "Hemograma" } });
  expect((await stored()).results).toBeNull();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(hemogram).toContainText("Hemoglobina: 13,5 g/dL (referência: 12,0 a 16,0)");
  await expect(hemogram).toContainText("Glicose: não lido");

  // Abrir redireciona para um endereço assinado que vence.
  const { id, fileKey } = await stored();
  const open = await page.request.get(`/api/exams/${id}/file`, { maxRedirects: 0 });
  expect(open.status()).toBe(302);
  expect(open.headers().location).toContain(`/r2/exames-teste/${fileKey}?X-Amz-Expires=120`);
  expect(open.headers().location).toContain("X-Amz-Signature=");
  // Mais estrito que o padrão do app (next.config.ts).
  expect(open.headers()["referrer-policy"]).toBe("no-referrer");

  // O link do médico só leva o que foi marcado.
  await page.getByRole("button", { name: "Link para o médico" }).click();
  await page.getByRole("checkbox", { name: /Hemograma/ }).check();
  await page.getByRole("button", { name: "Gerar link" }).click();
  const url = await page.getByLabel("Endereço do link").inputValue();
  const doctor = await (await browser.newContext()).newPage();
  await doctor.goto(url);
  await expect(doctor.getByText("Hemoglobina: 13,5 g/dL")).toBeVisible();
  await expect(doctor.getByText("Raio X")).toHaveCount(0);
  const token = url.split("#")[1];
  const other = await db.exam.findFirstOrThrow({ where: { patientId, kind: "Raio X" } });
  expect((await doctor.request.post("/api/shared-report/exam", { data: { token, examId: id } })).status()).toBe(200);
  expect((await doctor.request.post("/api/shared-report/exam", { data: { token, examId: other.id } })).status()).toBe(404);

  // Excluir pede a palavra, apaga o arquivo no bucket e registra sem conteúdo.
  await page.goto(`/patients/${patientId}`);
  await hemogram.getByRole("button", { name: "Excluir" }).click();
  const confirm = page.getByRole("button", { name: "Apagar para sempre" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("textbox", { name: /Digite EXCLUIR/ }).fill("EXCLUIR");
  await confirm.click();
  await expect(hemogram).toHaveCount(0);
  const files = (await (await page.request.get(`${R2}/files`)).json()) as string[];
  expect(files).not.toContain(`/r2/exames-teste/${fileKey}`);
  expect(files).toContain(`/r2/exames-teste/${other.fileKey}`);
  expect((await stored()).deletedAt).not.toBeNull();
  expect((await page.request.get(`/api/exams/${id}/file`, { maxRedirects: 0 })).status()).toBe(404);
  expect((await doctor.request.post("/api/shared-report/exam", { data: { token, examId: id } })).status()).toBe(404);

  const audit = await db.auditLog.findMany({ where: { entity: "exam", entityId: id }, orderBy: { createdAt: "asc" } });
  expect(audit.map((entry) => entry.action)).toEqual(["create", "update", "open", "delete"]);
  expect(JSON.stringify(audit)).not.toMatch(/Hemo|13,5/);

  // Nada do exame foi para o Sentry ou o PostHog.
  const sent = JSON.stringify(await (await page.request.get(`${R2}/recorded`)).json());
  expect(sent).not.toMatch(/Hemoglobina|Hemograma|Laboratorio Sintetico/);
  await db.$disconnect();
});
