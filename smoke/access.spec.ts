/**
 * Níveis de acesso contra o app real e um Postgres real: quem criou o paciente, admin,
 * cuidadora, parente e uma pessoa removida, rota por rota. O estranho está em isolation.spec.ts.
 *
 * Ainda não há tela de convite, então o teste grava o convite direto no banco, pendente, como
 * a tela vai fazer. Quem o liga à conta é o próprio app, quando a pessoa confirma o e-mail e entra.
 */
import { PrismaClient, type AccessLevel } from "@prisma/client";
import { expect, test, type APIRequestContext, type APIResponse, type Page } from "@playwright/test";
import { examForm, login, newEmail } from "./helpers";

/** 0: sem acesso. */
type Role = "removida" | "parente" | "cuidadora" | "admin" | "criadora";
const RANK: Record<Role, number> = { removida: 0, parente: 1, cuidadora: 2, admin: 3, criadora: 4 };

interface Ids {
  patient: string;
  name: string;
  note: string;
  hourly: string;
  medication: string;
  appointment: string;
  dose: string;
  /** Um registro rápido feito por quem criou. */
  record: string;
  /** Um link para o médico gerado por quem criou. */
  link: string;
  /** Um exame enviado por quem criou. */
  exam: string;
  /** Dois remédios que quem criou já pôs na lixeira: um para restaurar, um para apagar de vez. */
  restorable: string;
  purgeable: string;
  /** Vínculo de outra pessoa, para tentar mudar e remover. */
  member: string;
}

interface Step {
  name: string;
  min: Role;
  send: (request: APIRequestContext, ids: Ids) => Promise<APIResponse>;
  /** Status de quem não tem o nível. */
  denied: number | ((role: Role) => number);
}

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);

/** A ordem importa: leituras, escritas e por fim as exclusões, cada uma seguida da restauração. */
const STEPS: Step[] = [
  { name: "ver o paciente", min: "parente", send: (r, i) => r.get(`/api/patients/${i.patient}`), denied: 404 },
  { name: "ver a anotação", min: "parente", send: (r, i) => r.get(`/api/notes/${i.note}`), denied: 403 },
  { name: "exportar os remédios", min: "parente", send: (r, i) => r.post(`/api/patients/${i.patient}/medications-export`, { data: { day: day(0) } }), denied: 404 },
  { name: "ver os remédios", min: "parente", send: (r, i) => r.get(`/api/medications?patientId=${i.patient}`), denied: 404 },
  { name: "ver os exames", min: "parente", send: (r, i) => r.get(`/api/exams?patientId=${i.patient}`), denied: 404 },
  { name: "baixar um exame", min: "parente", send: (r, i) => r.get(`/api/exams/${i.exam}/file?baixar=1`), denied: 404 },
  { name: "enviar exame", min: "cuidadora", send: (r, i) => r.post("/api/exams", { multipart: examForm(i.patient, "outro") }), denied: 404 },
  { name: "ler exame com IA", min: "cuidadora", send: (r, i) => r.post(`/api/exams/${i.exam}/read`), denied: 404 },
  { name: "confirmar valores do exame", min: "cuidadora", send: (r, i) => r.put(`/api/exams/${i.exam}`, { data: { results: [{ name: "Hemoglobina", value: "13" }] } }), denied: 404 },
  { name: "editar anotação", min: "cuidadora", send: (r, i) => r.put(`/api/notes/${i.note}`, { data: { detalhesExtras: "editado" } }), denied: 403 },
  { name: "criar anotação", min: "cuidadora", send: (r, i) => r.post("/api/notes", { data: { patientId: i.patient, data: day(1) } }), denied: 404 },
  { name: "criar registro por horário", min: "cuidadora", send: (r, i) => r.post(`/api/notes/${i.note}/hourly`, { data: { hora: "10:00", descricao: "novo" } }), denied: 403 },
  { name: "tirar registro por horário", min: "cuidadora", send: (r, i) => r.delete(`/api/notes/${i.note}/hourly/${i.hourly}`), denied: 403 },
  { name: "criar remédio", min: "cuidadora", send: (r, i) => r.post("/api/medications", { data: { patientId: i.patient, nome: "outro", dosagem: "1mg", frequencia: "1x" } }), denied: 404 },
  { name: "editar remédio", min: "cuidadora", send: (r, i) => r.put(`/api/medications/${i.medication}`, { data: { dosagem: "20mg" } }), denied: 404 },
  { name: "marcar consulta", min: "cuidadora", send: (r, i) => r.post("/api/appointments", { data: { patientId: i.patient, date: day(-5), time: "09:00" } }), denied: 404 },
  { name: "editar consulta", min: "cuidadora", send: (r, i) => r.put(`/api/appointments/${i.appointment}`, { data: { date: day(-6), time: "09:30" } }), denied: 404 },
  { name: "cancelar consulta", min: "cuidadora", send: (r, i) => r.put(`/api/appointments/${i.appointment}`, { data: { status: "cancelada" } }), denied: 404 },
  { name: "ver as doses de hoje", min: "parente", send: (r, i) => r.get(`/api/doses?patientId=${i.patient}&offset=0`), denied: 404 },
  { name: "desfazer uma dose", min: "cuidadora", send: (r, i) => r.delete(`/api/doses/${i.dose}`), denied: 404 },
  { name: "marcar uma dose", min: "cuidadora", send: (r, i) => r.post("/api/doses", { data: { medicationId: i.medication, day: day(0), time: "08:00", offset: 0 } }), denied: 404 },
  { name: "informar quantidade do remédio", min: "cuidadora", send: (r, i) => r.post(`/api/medications/${i.medication}/stock`, { data: { quantity: 10, tzOffset: 0 } }), denied: 404 },
  { name: "gerar link para o médico", min: "cuidadora", send: (r, i) => r.post("/api/report-links", { data: { patientId: i.patient, end: day(0) } }), denied: 404 },
  { name: "ver os links", min: "cuidadora", send: (r, i) => r.get(`/api/report-links?patientId=${i.patient}`), denied: 404 },
  { name: "revogar link de outra pessoa", min: "admin", send: (r, i) => r.delete(`/api/report-links/${i.link}`), denied: 404 },
  { name: "registrar banho", min: "cuidadora", send: (r, i) => r.post("/api/records", { data: { patientId: i.patient, type: "banho", offset: 0 } }), denied: 404 },
  { name: "apagar registro de outra pessoa", min: "admin", send: (r, i) => r.delete(`/api/records/${i.record}`), denied: 404 },
  { name: "escolher os registros", min: "admin", send: (r, i) => r.put(`/api/patients/${i.patient}/quick-types`, { data: { types: ["banho"] } }), denied: 404 },
  { name: "resumo com IA", min: "cuidadora", send: (r, i) => r.post("/api/ai/resumo", { data: { patientId: i.patient } }), denied: 404 },
  { name: "editar saúde e contatos", min: "admin", send: (r, i) => r.put(`/api/patients/${i.patient}/health`, { data: { alergias: "poeira" } }), denied: 404 },
  { name: "editar paciente", min: "admin", send: (r, i) => r.put(`/api/patients/${i.patient}`, { data: { nome: i.name } }), denied: 404 },
  { name: "convidar", min: "admin", send: (r, i) => r.post(`/api/patients/${i.patient}/members`, { data: { email: newEmail("convidada"), nivel: "parente" } }), denied: 404 },
  { name: "mudar o nível de alguém", min: "admin", send: (r, i) => r.put(`/api/patients/${i.patient}/members/${i.member}`, { data: { nivel: "cuidadora" } }), denied: 404 },
  { name: "remover alguém", min: "admin", send: (r, i) => r.delete(`/api/patients/${i.patient}/members/${i.member}`), denied: 404 },
  { name: "restaurar da lixeira", min: "admin", send: (r, i) => r.post(`/api/trash/medications/${i.restorable}`), denied: 404 },
  // Admin vê a lixeira, então ouve o motivo; os demais nem sabem que o item existe.
  { name: "apagar de vez", min: "criadora", send: (r, i) => r.delete(`/api/trash/medications/${i.purgeable}`, { data: { confirmacao: "EXCLUIR" } }), denied: (role) => (role === "admin" ? 403 : 404) },
  { name: "excluir exame", min: "admin", send: (r, i) => r.delete(`/api/exams/${i.exam}`, { data: { confirmacao: "EXCLUIR" } }), denied: 404 },
  { name: "excluir remédio", min: "admin", send: (r, i) => r.delete(`/api/medications/${i.medication}`), denied: 404 },
  { name: "excluir anotação", min: "admin", send: (r, i) => r.delete(`/api/notes/${i.note}`), denied: 403 },
  { name: "restaurar anotação", min: "admin", send: (r, i) => r.post(`/api/trash/notes/${i.note}`), denied: 404 },
  { name: "excluir paciente", min: "admin", send: (r, i) => r.delete(`/api/patients/${i.patient}`), denied: 404 },
  { name: "restaurar paciente", min: "admin", send: (r, i) => r.post(`/api/trash/patients/${i.patient}`), denied: 404 },
];

const created = async (response: APIResponse) => {
  expect(response.ok(), response.url()).toBe(true);
  return (await response.json()).id as string;
};

async function seed(owner: Page, role: Role): Promise<Ids> {
  const api = owner.request;
  const name = `Paciente-${role}-${Date.now()}`;
  const patient = await created(await api.post("/api/patients", { data: { nome: name } }));
  const note = await created(await api.post("/api/notes", { data: { patientId: patient, data: day(2), detalhesExtras: "original" } }));
  const hourly = await created(await api.post(`/api/notes/${note}/hourly`, { data: { hora: "08:00", descricao: "registro" } }));
  const med = async (nome: string) =>
    created(await api.post("/api/medications", { data: { patientId: patient, nome: `${nome}-${role}`, dosagem: "10mg", frequencia: "1x" } }));
  const medication = await med("em-uso");
  const restorable = await med("lixo-restauravel");
  const purgeable = await med("lixo-descartavel");
  for (const id of [restorable, purgeable]) expect((await api.delete(`/api/medications/${id}`)).ok()).toBe(true);
  expect((await api.put(`/api/medications/${medication}`, { data: { reminderTimes: ["08:00"] } })).ok()).toBe(true);
  expect((await api.post("/api/doses", { data: { medicationId: medication, day: day(0), time: "08:00", offset: 0 } })).ok()).toBe(true);
  const [{ given }] = await (await api.get(`/api/doses?patientId=${patient}&offset=0`)).json();
  const appointment = await created(await api.post("/api/appointments", { data: { patientId: patient, date: day(-3), time: "10:00" } }));
  const record = await created(await api.post("/api/records", { data: { patientId: patient, type: "banho", offset: 0 } }));
  const link = await created(await api.post("/api/report-links", { data: { patientId: patient, end: day(0) } }));
  const exam = await created(await api.post("/api/exams", { multipart: examForm(patient, "Exame sintético") }));
  return { exam, link, patient, name, note, hourly, medication, appointment, record, dose: given.id, restorable, purgeable, member: "" };
}

test("cada nível faz o que pode e nada além, e quem foi removida não vê nada", async ({ browser }) => {
  test.setTimeout(240_000);
  const db = new PrismaClient({ datasourceUrl: process.env.SMOKE_DATABASE_URL });
  const newPage = async () => (await browser.newContext()).newPage();

  const owner = await newPage();
  await login(owner, newEmail("criadora"));

  for (const role of Object.keys(RANK) as Role[]) {
    const ids = await seed(owner, role);
    const other = newEmail("outra-pessoa");
    const invite = (email: string, nivel: AccessLevel) =>
      db.patientMember.create({ data: { patientId: ids.patient, email, nivel, invitedById: "teste" } });
    ids.member = (await invite(other, "admin")).id;

    let page = owner;
    if (role !== "criadora") {
      const email = newEmail(role);
      // A removida era admin: depois de removida não pode sobrar nada.
      const { id } = await invite(email, role === "removida" ? "admin" : role);
      page = await newPage();
      await login(page, email);
      const linked = await db.patientMember.findUniqueOrThrow({ where: { id } });
      expect(linked.userId, role).not.toBeNull();
      expect(linked.acceptedAt, role).not.toBeNull();
      if (role === "removida") await db.patientMember.update({ where: { id }, data: { removedAt: new Date() } });
    }
    const rank = RANK[role];
    const has = (min: Role) => rank >= RANK[min];
    const bodies: string[] = [];
    const read = async (path: string) => {
      const body = await (await page.request.get(path)).text();
      bodies.push(body);
      return body;
    };

    // Listas e cópia dos dados.
    for (const path of ["/api/patients", "/api/dashboard/stats", `/api/today?date=${day(0)}`]) {
      expect((await read(path)).includes(ids.name), `${role} ${path}`).toBe(has("parente"));
    }
    expect((await read("/api/export")).includes(ids.name), `${role} /api/export`).toBe(has("admin"));

    // Telas.
    const screens: [string, Role, string][] = [
      [`/patients`, "parente", ids.name],
      [`/patients/${ids.patient}`, "parente", ids.name],
      [`/patients/${ids.patient}/notes/${ids.note}`, "parente", "original"],
      [`/patients/${ids.patient}/notes/${ids.note}/edit`, "cuidadora", "original"],
      [`/lixeira`, "admin", `lixo-restauravel-${role}`],
    ];
    for (const [path, min, text] of screens) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const content = await page.content();
      bodies.push(content);
      expect(content.includes(text), `${role} ${path}`).toBe(has(min));
    }

    // A tela de acesso é a única que mostra o e-mail das outras pessoas, e só para admin.
    await page.goto(`/patients/${ids.patient}/acesso`);
    await page.waitForLoadState("networkidle");
    expect((await page.content()).includes(other), `${role} acesso`).toBe(has("admin"));

    const snapshot = async () =>
      (await (await owner.request.get("/api/export")).json()).patients.find((p: { id: string }) => p.id === ids.patient);
    const before = await snapshot();

    const results: string[] = [];
    const expected: string[] = [];
    for (const step of STEPS) {
      const response = await step.send(page.request, ids);
      bodies.push(await response.text());
      results.push(`${step.name}: ${response.ok() ? "ok" : response.status()}`);
      const denied = typeof step.denied === "function" ? step.denied(role) : step.denied;
      expected.push(`${step.name}: ${has(step.min) ? "ok" : denied}`);
    }
    expect(results, role).toEqual(expected);
    // Quem não pode escrever não deixou rastro nenhum.
    if (rank < RANK.cuidadora) expect(await snapshot(), role).toEqual(before);
    // Fora da tela de acesso, o e-mail de outra pessoa não aparece em resposta nenhuma.
    for (const body of bodies) expect(body, role).not.toContain(other);
  }

  // Sem confirmar o e-mail não há sessão, e o convite continua sem dono.
  const patient = await created(await owner.request.post("/api/patients", { data: { nome: "Paciente-convite" } }));
  const email = newEmail("sem-confirmar");
  const { id } = await db.patientMember.create({ data: { patientId: patient, email, nivel: "admin", invitedById: "teste" } });
  const stranger = await newPage();
  const signUp = await stranger.request.post("/api/auth/sign-up/email", {
    headers: { origin: "http://localhost:3100", "x-forwarded-for": "10.9.9.9" },
    data: { email, password: "senha-sintetica", name: "" },
  });
  expect(signUp.status()).toBe(200);
  expect((await stranger.request.get(`/api/patients/${patient}`)).status()).toBe(401);
  expect((await db.patientMember.findUniqueOrThrow({ where: { id } })).userId).toBeNull();

  await db.$disconnect();
});
