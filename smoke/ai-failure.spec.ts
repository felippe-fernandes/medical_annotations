import { expect, test, type Page } from "@playwright/test";
import { createNote, createPatient, login, newEmail } from "./helpers";

const NOTE = "detalhedaiaconfidencial";
const NAME = "Zuleica Segredoresumo";

/** Gera o resumo pela tela, com uma anotação que faz a IA falsa responder o que o teste pede. */
async function summarize(page: Page, marker: string) {
  await login(page, newEmail("ia"));
  const patientId = await createPatient(page, NAME);
  await createNote(page, patientId, `${NOTE} ${marker}`, "registro sintético");
  await page.goto(`/patients/${patientId}`);
  await page.getByRole("button", { name: "Resumo com IA" }).click();
  await page.getByRole("button", { name: "Gerar resumo" }).click();
}

const failures = [
  { marker: "FALHA-IA-413", says: "anotações demais", tags: { status: "413", codigo: "rate_limit_exceeded", tipo: "tokens", janela: "TPM", limite: "8000", pedido: "12345" } },
  { marker: "FALHA-IA-404", says: "problema de configuração", tags: { status: "404", codigo: "model_not_found", tipo: "invalid_request_error" } },
  // Espera pedida longa demais: sem segunda tentativa.
  { marker: "FALHA-IA-429", says: "limite de uso", tags: { status: "429", codigo: "rate_limit_exceeded" } },
];

for (const { marker, says, tags } of failures) {
  test(`${marker}: a tela explica, o app segue e o Sentry recebe o erro sem conteúdo`, async ({ page, request }) => {
    await summarize(page, marker);
    await expect(page.getByText("O resumo não foi gerado")).toBeVisible();
    await expect(page.getByText(says)).toBeVisible();
    await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();

    await page.getByRole("button", { name: "Fechar" }).click();
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    if (process.env.SMOKE_SEM_OBSERVABILIDADE) return;
    const sentry = async () =>
      ((await (await request.get("http://localhost:54999/recorded")).json()) as { service: string; body: string }[])
        .filter((r) => r.service === "sentry")
        .map((r) => r.body);
    const wanted = Object.entries({ modelo_ia: "openai/gpt-oss-120b", ...tags }).map(([k, v]) => `"${k}":"${v}"`);
    await expect.poll(async () => (await sentry()).some((body) => wanted.every((tag) => body.includes(tag)))).toBe(true);
    const sent = (await sentry()).join("\n");
    for (const secret of [NOTE, NAME, marker, "org_sintetica", "smoke-groq-key"]) expect(sent).not.toContain(secret);
  });
}

test("limite que passa em segundos: tenta de novo uma vez e entrega o resumo", async ({ page }) => {
  await summarize(page, `FALHA-IA-429-UMA-${Date.now().toString(36)}`);
  await expect(page.getByText("Texto sintético da IA")).toBeVisible();
});
