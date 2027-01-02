import { expect, test } from "@playwright/test";
import { createMedication, createNote, createPatient, login, newEmail } from "./helpers";

test.skip(Boolean(process.env.SMOKE_SEM_OBSERVABILIDADE), "sem chaves não há envio para conferir");

// O posthog-js descarta navegadores automatizados.
test.use({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36" });

const SECRETS = {
  patient: "Zuleica Segredonome",
  details: "detalheconfidencial",
  hourly: "registroconfidencial",
  medication: "Remediosecreto",
  ai: "Texto sintético da IA",
  dose: "10mg",
  newDose: "987mcg",
  focus: "destaqueconfidencial",
};

type Recorded = { service: "posthog" | "sentry"; url: string; body: string };

test("eventos e erros saem sem conteúdo médico, e-mail ou id de registro", async ({ page, request }) => {
  // O headless se denuncia também em userAgentData.brands ("HeadlessChrome"), não só no user agent.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => undefined });
  });
  const email = newEmail("observa");
  await login(page, email);
  const patientId = await createPatient(page, SECRETS.patient);
  const noteId = await createNote(page, patientId, SECRETS.details, SECRETS.hourly);
  await createMedication(page, patientId, SECRETS.medication);

  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await page.getByPlaceholder("Ex: 500mg").fill(SECRETS.newDose);
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText(SECRETS.newDose).first()).toBeVisible();

  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar PDF" }).click();
  await download;

  const summary = await page.request.post("/api/ai/resumo", { data: { patientId, focus: SECRETS.focus } });
  expect(summary.status()).toBe(200);
  const failure = await page.request.get("/api/dev/erro-teste?token=segredodaquery");
  expect(failure.status()).toBe(500);
  expect((await page.request.get("/api/dev/erro-teste?tipo=banco")).status()).toBe(500);

  const read = async () => (await (await request.get("http://localhost:54999/recorded")).json()) as Recorded[];
  const eventsSent = async () => {
    const all = (await read()).filter((r) => r.service === "posthog").map((r) => r.body).join("\n");
    return [
      "login_concluido", "paciente_criado", "nota_diaria_criada", "nota_horaria_criada",
      "medicamento_criado", "medicamento_alterado", "resumo_ia_gerado", "pdf_exportado", "$pageview",
    ].filter((name) => !all.includes(`"${name}"`));
  };
  await expect.poll(eventsSent, { timeout: 20_000 }).toEqual([]);
  const sentry = async () => (await read()).filter((r) => r.service === "sentry").map((r) => r.body).join("\n");
  await expect.poll(sentry, { timeout: 10_000 }).toContain('"codigo":"P2025"');

  const sent = (await read()).map((r) => `${r.url}\n${r.body}`).join("\n");
  const forbidden = [...Object.values(SECRETS), email, "segredodaquery", "Medicamento Sintético", patientId, noteId];
  expect(forbidden.filter((value) => sent.includes(value))).toEqual([]);
  expect(sent).toContain('"campo":"dosagem"');
  // Fora de produção: tudo marcado como local e sem identificar ninguém.
  expect(sent).toContain('"ambiente":"local"');
  expect(sent).not.toContain('"ambiente":"production"');
  expect(sent).not.toContain('"$identify"');
  expect(sent).toContain("teste:anonimo");
  // A frase da biblioteca vai; o que alguém digitou é mascarado.
  expect(sent).toContain('"tabela":"rate_limit"');
  expect(sent).toContain('"operacao":"update"');
  expect(sent).toContain("No record was found for an update.");
  expect(sent).toContain("failed to save");
  for (const personal of ["Maria Sintética", "maria.sintetica", "90000-0000"]) expect(sent).not.toContain(personal);
});

test("a rota de erro responde 404 sem login", async ({ request }) => {
  expect((await request.get("/api/dev/erro-teste")).status()).toBe(404);
});
