import { expect, type Page } from "@playwright/test";

/** Usuário novo a cada execução: os testes nunca dependem de limpar o banco. */
export const newEmail = (name: string) => `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemplo.test`;

export const PASSWORD = "senha-sintetica";
const APP = "http://localhost:3100";
const MAIL = "http://localhost:54999/mails";

/** O Better Auth limita tentativas por IP; cada pessoa de teste tem o seu. */
export const ipHeaders = () => {
  const part = () => 1 + Math.floor(Math.random() * 250);
  return { origin: APP, "x-forwarded-for": `10.${part()}.${part()}.${part()}` };
};

/** Último link enviado por e-mail para este endereço. */
export async function mailedLink(page: Page, email: string) {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const mails = (await (await page.request.get(MAIL)).json()) as { to: string; text: string }[];
      link = mails.filter((mail) => mail.to === email).at(-1)?.text.match(/https?:\/\/\S+/)?.[0];
      return link;
    })
    .toBeTruthy();
  return link as string;
}

/** Cria a conta pela API e confirma o e-mail pelo link recebido. */
export async function register(page: Page, email: string) {
  const created = await page.request.post("/api/auth/sign-up/email", {
    headers: ipHeaders(),
    data: { email, password: PASSWORD, name: "", callbackURL: "/dashboard" },
  });
  expect(created.status()).toBe(200);
  await page.request.get(await mailedLink(page, email));
  // A confirmação já abre uma sessão; o teste entra pela tela, como a pessoa faria.
  await page.context().clearCookies();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ipHeaders()["x-forwarded-for"] });
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function login(page: Page, email: string) {
  await register(page, email);
  await signIn(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  // Primeira vez: o tour abre, e pular fica guardado.
  const skip = page.getByRole("button", { name: "Pular o tour" });
  await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/tour") && response.request().method() === "POST"),
    skip.click(),
  ]);
}

export async function createPatient(page: Page, name: string) {
  await page.goto("/patients/new");
  await page.getByLabel("Nome", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Cadastrar paciente" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return page.url().split("/").pop() as string;
}

/** Um PNG de um ponto: o bastante para o envio e para a leitura pela IA falsa. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

export const examForm = (patientId: string, kind: string, file: Buffer = PNG) => ({
  patientId,
  kind,
  day: new Date().toISOString().slice(0, 10),
  file: { name: "sintetico.png", mimeType: "image/png", buffer: file },
});

export async function createNote(page: Page, patientId: string, details: string, hourly: string) {
  await page.goto(`/patients/${patientId}/notes/new`);
  await page.getByPlaceholder("Descrição do registro...").fill(hourly);
  await page.getByRole("button", { name: "Adicionar Registro" }).click();
  await page.getByPlaceholder("Observações adicionais...").fill(details);
  await page.getByRole("button", { name: "Salvar anotação" }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${patientId}/notes/(?!new)[a-z0-9]+$`));
  await expect(page.getByText(hourly)).toBeVisible();
  return page.url().split("/").pop() as string;
}

export async function createMedication(page: Page, patientId: string, name: string) {
  await page.goto(`/patients/${patientId}`);
  await page.getByRole("button", { name: "Adicionar medicamento" }).click();
  await page.getByPlaceholder("Ex: Paracetamol").fill(name);
  await page.getByPlaceholder("Ex: 500mg").fill("10mg");
  await page.getByPlaceholder("Ex: 8 em 8 horas").fill("1x ao dia");
  await page.getByRole("button", { name: "Salvar medicamento" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}
