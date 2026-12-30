/**
 * O que cada nível vê na tela, num paciente preenchido e num vazio. Quem não pode alterar lê as
 * mesmas seções, sem os botões. A trava de verdade é no servidor: access.spec.ts.
 */
import { PrismaClient, type AccessLevel } from "@prisma/client";
import { expect, test, type Page } from "@playwright/test";
import { login, newEmail } from "./helpers";

const WRITE_BUTTONS = [/Marcar como dado/, /Informar quantidade/, "Link para o médico", /^(Adicionar|Editar|Escolher)$/, "Adicionar medicamento", "Pressão", "Banho"];

const post = async (page: Page, path: string, data: object) => {
  const response = await page.request.post(path, { data });
  expect(response.ok(), path).toBe(true);
  return (await response.json()).id as string;
};

test("Leitor vê tudo em leitura; Anotador e Administrador continuam com o que tinham", async ({ browser }) => {
  test.setTimeout(180_000);
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const newPage = async () => (await browser.newContext()).newPage();
  const owner = await newPage();
  await login(owner, newEmail("dona-niveis"));

  const full = await post(owner, "/api/patients", { nome: "Paciente Preenchido" });
  const empty = await post(owner, "/api/patients", { nome: "Paciente Sem Nada" });
  const med = await post(owner, "/api/medications", { patientId: full, nome: "Remédio Marcado", dosagem: "5 mg", frequencia: "2x", reminderTimes: ["08:00"] });
  await post(owner, `/api/medications/${med}/stock`, { quantity: 1, tzOffset: 0 });
  await post(owner, "/api/records", { patientId: full, type: "banho", offset: 0 });
  await post(owner, "/api/medications", { patientId: empty, nome: "Remédio Solto", dosagem: "1 mg", frequencia: "1x" });
  const health = await owner.request.put(`/api/patients/${full}/health`, { data: { alergias: "Dipirona", condicoes: "Hipertensão" } });
  expect(health.ok()).toBe(true);

  for (const level of ["parente", "cuidadora", "admin"] as AccessLevel[]) {
    const email = newEmail(`nivel-${level}`);
    for (const patientId of [full, empty]) {
      await db.patientMember.create({ data: { patientId, email, nivel: level, invitedById: "teste" } });
    }
    const page = await newPage();
    await login(page, email);
    const writes = level !== "parente";
    const heading = (name: string) => page.getByRole("heading", { name, exact: true });

    await page.goto(`/patients/${full}`);
    for (const name of ["Remédios de hoje", "Registros do dia", "Consultas", "Saúde e contatos", "Medicamentos"]) {
      await expect(heading(name), `${level} ${name}`).toBeVisible();
    }
    await expect(page.getByTestId("alergias"), level).toContainText("Dipirona");
    await expect(page.getByText("Hipertensão"), level).toBeVisible();
    await expect(page.getByTestId("dose"), level).toHaveCount(1);
    await expect(page.getByTestId("acabando"), level).toContainText("Remédio Marcado");
    await expect(page.getByRole("button", { name: /Marcar como dado/ }), level).toHaveCount(writes ? 1 : 0);
    await expect(page.getByRole("button", { name: "Link para o médico" }), level).toHaveCount(writes ? 1 : 0);
    if (!writes) {
      for (const name of WRITE_BUTTONS) await expect(page.getByRole("button", { name }), String(name)).toHaveCount(0);
    }

    await page.goto(`/patients/${empty}`);
    await expect(page.getByTestId("seu-acesso"), level).toBeVisible();
    await expect(heading("Registros do dia"), level).toBeVisible();
    await expect(heading("Saúde e contatos"), level).toBeVisible();
    // Só quem não altera lê o aviso de que não há dose; os outros seguem sem a seção, como antes.
    await expect(page.getByText("Nenhum remédio com horário marcado."), level).toHaveCount(writes ? 0 : 1);

    await page.goto("/dashboard");
    await expect(page.getByTestId("acabando"), level).toContainText("Remédio Marcado");
    await expect(page.getByTestId("dose"), level).toHaveCount(1);
    await expect(page.getByText("Nada registrado hoje."), level).toHaveCount(writes ? 0 : 1);
    if (!writes) {
      for (const path of ["/dashboard", "/medications"]) {
        await page.goto(path);
        await expect(page.getByRole("main").getByText("Remédio Marcado").first(), path).toBeVisible();
        for (const name of WRITE_BUTTONS) await expect(page.getByRole("button", { name }), `${path} ${name}`).toHaveCount(0);
        await expect(page.getByRole("link", { name: /Anotar|Editar|Adicionar/ }), path).toHaveCount(0);
      }
    }
  }
  await db.$disconnect();
});
