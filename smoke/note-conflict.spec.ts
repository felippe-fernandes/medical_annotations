/**
 * Duas telas na mesma anotação: a segunda não pode apagar, sem aviso, o que a primeira salvou.
 */
import { expect, test, type Page } from "@playwright/test";
import { createNote, createPatient, login, newEmail } from "./helpers";

const details = (page: Page) => page.getByPlaceholder("Observações adicionais...");
const save = (page: Page) => page.getByRole("button", { name: "Salvar alterações" }).click();

test("quem salva por último precisa ver o que mudou", async ({ page }) => {
  await login(page, newEmail("conflito"));
  const patient = await createPatient(page, "Paciente Sintético");
  const note = await createNote(page, patient, "primeira versão", "sintetico-das-oito");
  const edit = `/patients/${patient}/notes/${note}/edit`;
  const stored = async () => (await (await page.request.get(`/api/notes/${note}`)).json()).detalhesExtras;

  const other = await page.context().newPage();
  await page.goto(edit);
  await other.goto(edit);

  await details(other).fill("escrito na outra tela");
  await save(other);
  await expect(other).toHaveURL(new RegExp(`/notes/${note}$`));

  await details(page).fill("escrito nesta tela");
  await save(page);
  const dialog = page.getByRole("dialog", { name: "Esta anotação mudou" });
  await expect(dialog).toContainText("escrito na outra tela");
  expect(await stored()).toBe("escrito na outra tela");

  await dialog.getByRole("button", { name: "Salvar a minha por cima" }).click();
  await expect(page).toHaveURL(new RegExp(`/notes/${note}$`));
  expect(await stored()).toBe("escrito nesta tela");

  // O que foi substituído continua guardado, com quem escreveu, e sai na cópia dos dados.
  const [exported] = (await (await page.request.get("/api/export")).json()).patients;
  const [{ versions, createdById, updatedById }] = exported.dailyNotes;
  expect(versions.map((v: { detalhesExtras: string }) => v.detalhesExtras)).toEqual([
    "primeira versão",
    "escrito na outra tela",
  ]);
  for (const version of versions) expect(version.authorId).toBe(createdById);
  expect(updatedById).toBe(createdById);
});
