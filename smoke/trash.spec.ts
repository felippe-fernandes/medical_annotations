import { expect, test, type Page } from "@playwright/test";
import { createMedication, createNote, createPatient, login, newEmail } from "./helpers";

const trashItem = (page: Page, title: string) =>
  page.getByTestId("trash-item").filter({ has: page.getByRole("heading", { name: title }) });

test("excluir manda para a lixeira, restaurar devolve e apagar exige confirmação", async ({ page }) => {
  // O medicamento ainda pergunta pelo confirm do navegador.
  page.on("dialog", (dialog) => dialog.accept());
  const confirmDelete = () => page.getByRole("alertdialog").getByRole("button", { name: "Sim, excluir" }).click();

  await login(page, newEmail("lixeira"));
  const patientId = await createPatient(page, "Paciente Lixeira");
  const noteId = await createNote(page, patientId, "detalhe da primeira", "registro da primeira");
  await createMedication(page, patientId, "Remédio Lixeira");

  // Medicamento: some da lista e aparece na lixeira.
  await page.getByTitle("Deletar").click();
  await expect(page.getByRole("heading", { name: "Remédio Lixeira" })).toHaveCount(0);

  // Anotação: some das telas, e o dia fica livre para uma nova.
  await page.goto(`/patients/${patientId}/notes/${noteId}`);
  await page.getByRole("button", { name: "Excluir anotação" }).click();
  await confirmDelete();
  await expect(page).toHaveURL(new RegExp(`/patients/${patientId}$`));
  await expect(page.getByText("Nenhuma anotação ainda")).toBeVisible();
  expect((await page.request.get(`/api/notes/${noteId}`)).status()).toBe(404);

  await page.goto("/lixeira");
  await expect(trashItem(page, "Medicamento: Remédio Lixeira")).toBeVisible();
  await expect(page.getByTestId("trash-item")).toHaveCount(2);

  const secondId = await createNote(page, patientId, "detalhe da segunda", "registro da segunda");
  await page.goto("/lixeira");
  const oldNote = page.getByTestId("trash-item").filter({ hasText: "Anotação de" });
  await oldNote.getByRole("button", { name: "Restaurar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Já existe uma anotação ativa" })).toBeVisible();

  expect((await page.request.delete(`/api/notes/${secondId}`)).status()).toBe(200);
  await page.goto("/lixeira");
  await page
    .getByTestId("trash-item")
    .filter({ hasText: "1 registro por horário" })
    .last()
    .getByRole("button", { name: "Restaurar" })
    .click();
  await expect(page.getByTestId("trash-item")).toHaveCount(2);

  // Paciente: leva tudo junto e volta exatamente como estava.
  await page.goto(`/patients/${patientId}`);
  await page.getByRole("button", { name: "Excluir paciente" }).click();
  await confirmDelete();
  await expect(page).toHaveURL(/\/patients$/);
  await expect(page.getByText("Paciente Lixeira")).toHaveCount(0);
  expect((await page.request.get(`/api/patients/${patientId}`)).status()).toBe(404);
  expect((await page.request.get(`/api/medications?patientId=${patientId}`)).status()).toBe(404);
  const stats = await (await page.request.get("/api/dashboard/stats")).json();
  expect([stats.totalPatients, stats.totalNotes, stats.totalHourlyNotes]).toEqual([0, 0, 0]);

  await page.goto("/lixeira");
  await expect(page.getByTestId("trash-item")).toHaveCount(1);
  await trashItem(page, "Paciente: Paciente Lixeira").getByRole("button", { name: "Restaurar" }).click();
  await expect(page.getByTestId("trash-item")).toHaveCount(2); // o que já estava excluído antes continua
  await page.goto(`/patients/${patientId}`);
  await expect(page.getByRole("heading", { name: "Paciente Lixeira" })).toBeVisible();
  const restored = await (await page.request.get(`/api/patients/${patientId}`)).json();
  expect(restored.dailyNotes).toHaveLength(1);

  // Exclusão definitiva só com a palavra digitada.
  await page.goto("/lixeira");
  const medication = trashItem(page, "Medicamento: Remédio Lixeira");
  await medication.getByRole("button", { name: "Excluir definitivamente" }).click();
  const purge = medication.getByRole("button", { name: "Apagar para sempre" });
  await expect(purge).toBeDisabled();
  await medication.getByRole("textbox").fill("excluir");
  await expect(purge).toBeDisabled();
  await medication.getByRole("textbox").fill("EXCLUIR");
  await purge.click();
  await expect(medication).toHaveCount(0);

  // Exportação: tudo do usuário, inclusive a lixeira, e auditoria sem conteúdo.
  const response = await page.request.get("/api/export");
  expect(response.headers()["content-disposition"]).toContain("attachment");
  expect(response.headers()["cache-control"]).toContain("no-store");
  const data = await response.json();
  expect(data.patients).toHaveLength(1);
  expect(data.patients[0].dailyNotes).toHaveLength(2);
  expect(data.patients[0].dailyNotes.filter((n: { deletedAt: string | null }) => n.deletedAt)).toHaveLength(1);
  expect(new Set(data.auditLog.flatMap(Object.keys))).toEqual(
    new Set(["id", "userId", "action", "entity", "entityId", "createdAt"])
  );
  expect(new Set(data.auditLog.map((a: { action: string }) => a.action))).toEqual(
    new Set(["create", "delete", "restore", "purge", "export"])
  );
});

test("outro usuário não restaura, não apaga e não exporta o que não é dele", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await login(owner, newEmail("dono-lixeira"));
  const patientId = await createPatient(owner, "Paciente Alheio");
  expect((await owner.request.delete(`/api/patients/${patientId}`)).status()).toBe(200);

  const other = await (await browser.newContext()).newPage();
  await login(other, newEmail("intruso"));
  const restore = await other.request.post(`/api/trash/patients/${patientId}`);
  expect(restore.status()).toBe(404);
  const purge = await other.request.delete(`/api/trash/patients/${patientId}`, { data: { confirmacao: "EXCLUIR" } });
  expect(purge.status()).toBe(404);
  expect((await (await other.request.get("/api/export")).json()).patients).toEqual([]);

  const unconfirmed = await owner.request.delete(`/api/trash/patients/${patientId}`, { data: {} });
  expect(unconfirmed.status()).toBe(400);
  expect((await owner.request.post(`/api/trash/patients/${patientId}`)).status()).toBe(200);
});
