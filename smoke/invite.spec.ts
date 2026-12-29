/**
 * O caminho de quem usa: convidar pela tela, a pessoa criar a conta com aquele e-mail, ver o
 * paciente conforme o nível, assinar o que anota e perder o acesso quando é removida.
 */
import { expect, test, type Page } from "@playwright/test";
import { createNote, createPatient, login, mailedLink, newEmail, PASSWORD, signIn } from "./helpers";

async function invite(owner: Page, email: string, level: string) {
  await owner.getByLabel("E-mail da pessoa").fill(email);
  await owner.getByRole("radiogroup", { name: "O que a pessoa vai poder fazer" }).getByText(level, { exact: true }).click();
  await owner.getByRole("button", { name: "Convidar" }).click();
  await expect(owner.getByRole("status")).toContainText(`Convite enviado para ${email}.`);
}

const annotate = (page: Page) => page.getByRole("button", { name: "Anotar", exact: true });

test("convidar, anotar com nome, mudar o nível e remover", async ({ browser }) => {
  const newPage = async () => (await browser.newContext()).newPage();
  const owner = await newPage();
  const ownerEmail = newEmail("dona");
  await login(owner, ownerEmail);

  // Conta criada sem nome (como as de antes): o Início pergunta uma vez.
  await owner.getByLabel("Seu nome").fill("Marta");
  await owner.getByRole("button", { name: "Salvar nome" }).click();
  await expect(owner.getByLabel("Seu nome")).toHaveCount(0);

  const patient = await createPatient(owner, "Paciente Sintético");
  const note = await createNote(owner, patient, "dia tranquilo", "tomou café");
  // Sozinha no paciente, não há o que assinar.
  await expect(owner.getByText("Anotado por")).toHaveCount(0);

  await owner.goto(`/patients/${patient}`);
  await owner.getByRole("link", { name: "Quem tem acesso" }).click();
  const email = newEmail("filha");
  await invite(owner, email, "Leitor");
  await expect(owner.getByTestId("pessoa")).toContainText("Ainda não entrou");
  expect(await mailedLink(owner, email)).toContain("/login");

  // A pessoa cria a conta pela tela, com o nome, e confirma o e-mail.
  const guest = await newPage();
  await guest.context().setExtraHTTPHeaders({ "x-forwarded-for": "10.77.1.2" });
  await guest.goto("/register");
  await guest.getByLabel("Seu nome").fill("Clara");
  await guest.getByLabel("E-mail").fill(email);
  await guest.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await guest.getByLabel("Confirmar senha").fill(PASSWORD);
  await guest.getByRole("button", { name: "Criar conta" }).click();
  await expect(guest.getByText("Conta criada com sucesso!")).toBeVisible();
  await expect.poll(async () => mailedLink(guest, email)).toContain("verify-email");
  await guest.request.get(await mailedLink(guest, email));
  await guest.context().clearCookies();
  await signIn(guest, email);
  await expect(guest).toHaveURL(/\/dashboard$/);
  await guest.getByRole("button", { name: "Pular o tour" }).click();

  // Leitor: vê, sem nenhum botão de escrever, e a tela diz que o paciente é compartilhado.
  await expect(guest.getByRole("link", { name: "Paciente Sintético" })).toBeVisible();
  await expect(guest.getByText("Compartilhado com você")).toBeVisible();
  await guest.goto("/patients");
  await expect(guest.getByText("Compartilhado com você")).toBeVisible();
  await owner.goto("/patients");
  await expect(owner.getByText("Compartilhado", { exact: true })).toBeVisible();
  await owner.goto(`/patients/${patient}`);
  await expect(owner.getByTestId("seu-acesso")).toContainText("Seu acesso: Administrador.");
  await expect(owner.getByText("Anotado por")).toHaveCount(0);
  await owner.getByRole("link", { name: "Quem tem acesso" }).click();
  await expect(annotate(guest)).toHaveCount(0);
  await guest.goto(`/patients/${patient}`);
  await expect(guest.getByRole("heading", { name: "Paciente Sintético" })).toBeVisible();
  await expect(guest.getByTestId("seu-acesso")).toContainText("Seu acesso: Leitor.");
  await expect(guest.getByTestId("seu-acesso")).toContainText("Só um Administrador convida outras pessoas.");
  // Na lista de anotações, o que a outra pessoa escreveu vem assinado.
  await expect(guest.getByRole("link").filter({ hasText: "Anotado por Marta" })).toBeVisible();
  for (const name of ["Anotar hoje", "Editar anotação de hoje", "Adicionar medicamento", "Excluir paciente", "Quem tem acesso"]) {
    await expect(guest.getByText(name, { exact: true }), name).toHaveCount(0);
  }
  await guest.goto(`/patients/${patient}/notes/${note}`);
  await expect(guest.getByText("dia tranquilo")).toBeVisible();
  await expect(guest.getByText("Anotado por Marta")).toBeVisible();
  await expect(guest.getByText("Editar anotação")).toHaveCount(0);
  await expect(guest.getByText("Excluir anotação")).toHaveCount(0);

  // Vira anotadora: passa a anotar, e o que anota leva o nome dela para os outros.
  await owner.reload();
  const row = owner.getByTestId("pessoa");
  await expect(row).toContainText("Clara");
  await row.getByText("Anotador", { exact: true }).click();
  await expect(owner.getByText("Agora é anotador.")).toBeVisible();
  await guest.reload();
  await guest.getByRole("link", { name: "Editar anotação" }).click();
  await guest.getByPlaceholder("Descrição do registro...").fill("almoçou bem");
  await guest.getByRole("button", { name: "Adicionar Registro" }).click();
  await guest.getByPlaceholder("Observações adicionais...").fill("dia tranquilo, com visita");
  await guest.getByRole("button", { name: "Salvar alterações" }).click();
  // Ela não assina para si mesma.
  await expect(guest.getByText("Anotado por Marta", { exact: true })).toBeVisible();
  await expect(guest.getByText("última edição de Clara")).toHaveCount(0);
  await expect(guest.getByRole("listitem").filter({ hasText: "almoçou bem" })).not.toContainText("Clara");
  await expect(guest.getByText("Excluir anotação")).toHaveCount(0);
  const seen = await newPage();
  await signIn(seen, ownerEmail);
  await expect(seen).toHaveURL(/\/dashboard$/);
  await seen.goto(`/patients/${patient}/notes/${note}`);
  await expect(seen.getByText("Última edição de Clara")).toBeVisible();
  await expect(seen.getByText("Anotado por")).toHaveCount(0);
  await expect(seen.getByRole("listitem").filter({ hasText: "almoçou bem" })).toContainText("Clara");

  // Removida: o paciente some.
  await row.getByRole("button", { name: "Remover acesso" }).click();
  await owner.getByRole("button", { name: "Sim, remover" }).click();
  await expect(owner.getByTestId("pessoa")).toHaveCount(0);
  await guest.goto("/patients");
  await expect(guest.getByText("Nenhum paciente ainda")).toBeVisible();
  expect((await guest.request.get(`/api/patients/${patient}`)).status()).toBe(404);

  // Convidar de novo quem já tem conta vale na hora, sem sair e entrar.
  await invite(owner, email, "Administrador");
  await expect(owner.getByTestId("pessoa")).not.toContainText("Ainda não entrou");
  await guest.goto(`/patients/${patient}`);
  await expect(guest.getByRole("link", { name: "Quem tem acesso" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "Excluir paciente" })).toBeVisible();
});
