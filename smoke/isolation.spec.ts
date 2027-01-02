/**
 * Isolamento entre usuários contra o app real e um Postgres real. O Prisma ignora o RLS,
 * então o filtro por usuário de cada rota é a única barreira.
 *
 * Toda rota nova em app/api precisa entrar em ATTACKS; lib/__tests__/apiCoverage.test.ts
 * falha se faltar.
 */
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { examForm, createMedication, createNote, createPatient, login, newEmail } from "./helpers";

interface Ids {
  exam: string;
  patient: string;
  note: string;
  hourly: string;
  medication: string;
  appointment: string;
  dose: string;
  record: string;
  link: string;
}

interface Attack {
  route: string;
  method: "get" | "post" | "put" | "delete";
  url: (ids: Ids) => string;
  data?: (ids: Ids) => object;
  /** Status para outro usuário logado. */
  intruder: number;
  /** Status sem login. */
  anonymous?: number;
  multipart?: (ids: Ids) => Record<string, string>;
}

const SECRET = "Conteudosigiloso";

const today = new Date().toISOString().slice(0, 10);

const ATTACKS: Attack[] = [
  { route: "/api/patients", method: "get", url: () => "/api/patients", intruder: 200 },
  { route: "/api/patients", method: "post", url: () => "/api/patients", data: () => ({ nome: "" }), intruder: 400 },
  { route: "/api/patients/[id]", method: "get", url: (i) => `/api/patients/${i.patient}`, intruder: 404 },
  { route: "/api/patients/[id]", method: "put", url: (i) => `/api/patients/${i.patient}`, data: () => ({ nome: "trocado" }), intruder: 404 },
  { route: "/api/patients/[id]", method: "delete", url: (i) => `/api/patients/${i.patient}`, intruder: 404 },
  // Um id de vínculo qualquer basta: a recusa vem antes, por não ser admin do paciente.
  { route: "/api/patients/[id]/members", method: "post", url: (i) => `/api/patients/${i.patient}/members`, data: () => ({ email: "intruso@exemplo.test", nivel: "admin" }), intruder: 404 },
  { route: "/api/patients/[id]/members/[memberId]", method: "put", url: (i) => `/api/patients/${i.patient}/members/x`, data: () => ({ nivel: "admin" }), intruder: 404 },
  { route: "/api/patients/[id]/members/[memberId]", method: "delete", url: (i) => `/api/patients/${i.patient}/members/x`, intruder: 404 },
  { route: "/api/notes", method: "post", url: () => "/api/notes", data: (i) => ({ patientId: i.patient, data: "2026-01-01" }), intruder: 404 },
  { route: "/api/notes/[id]", method: "get", url: (i) => `/api/notes/${i.note}`, intruder: 403 },
  { route: "/api/notes/[id]", method: "put", url: (i) => `/api/notes/${i.note}`, data: () => ({ detalhesExtras: "trocado" }), intruder: 403 },
  { route: "/api/notes/[id]", method: "delete", url: (i) => `/api/notes/${i.note}`, intruder: 403 },
  { route: "/api/notes/[id]/hourly", method: "post", url: (i) => `/api/notes/${i.note}/hourly`, data: () => ({ hora: "09:00", descricao: "intruso" }), intruder: 403 },
  { route: "/api/notes/[id]/hourly/[hourlyId]", method: "delete", url: (i) => `/api/notes/${i.note}/hourly/${i.hourly}`, intruder: 403 },
  { route: "/api/medications", method: "get", url: (i) => `/api/medications?patientId=${i.patient}`, intruder: 404 },
  { route: "/api/medications", method: "post", url: () => "/api/medications", data: (i) => ({ patientId: i.patient, nome: "x", dosagem: "x", frequencia: "x" }), intruder: 404 },
  { route: "/api/medications/[id]", method: "put", url: (i) => `/api/medications/${i.medication}`, data: () => ({ dosagem: "999mg" }), intruder: 404 },
  { route: "/api/medications/[id]", method: "delete", url: (i) => `/api/medications/${i.medication}`, intruder: 404 },
  { route: "/api/ai/resumo", method: "post", url: () => "/api/ai/resumo", data: (i) => ({ patientId: i.patient }), intruder: 404 },
  { route: "/api/dashboard/stats", method: "get", url: () => "/api/dashboard/stats", intruder: 200 },
  { route: "/api/today", method: "get", url: () => `/api/today?date=${new Date().toISOString().slice(0, 10)}`, intruder: 200 },
  { route: "/api/tour", method: "get", url: () => "/api/tour", intruder: 200 },
  { route: "/api/tour", method: "post", url: () => "/api/tour", intruder: 200 },
  { route: "/api/appointments", method: "post", url: () => "/api/appointments", data: (i) => ({ patientId: i.patient, date: "2027-01-10", time: "10:00" }), intruder: 404 },
  { route: "/api/appointments/[id]", method: "put", url: (i) => `/api/appointments/${i.appointment}`, data: () => ({ status: "cancelada" }), intruder: 404 },
  { route: "/api/patients/[id]/health", method: "put", url: (i) => `/api/patients/${i.patient}/health`, data: () => ({ alergias: "invadido" }), intruder: 404 },
  { route: "/api/medications/[id]/stock", method: "post", url: (i) => `/api/medications/${i.medication}/stock`, data: () => ({ quantity: 1, tzOffset: 0 }), intruder: 404 },
  { route: "/api/patients/[id]/medications-export", method: "post", url: (i) => `/api/patients/${i.patient}/medications-export`, data: () => ({ day: today }), intruder: 404 },
  { route: "/api/exams", method: "get", url: (i) => `/api/exams?patientId=${i.patient}`, intruder: 404 },
  { route: "/api/exams", method: "post", url: () => "/api/exams", multipart: (i) => ({ patientId: i.patient, kind: "x", day: today }), intruder: 404 },
  { route: "/api/exams/[id]", method: "put", url: (i) => `/api/exams/${i.exam}`, data: () => ({ results: [] }), intruder: 404 },
  { route: "/api/exams/[id]", method: "delete", url: (i) => `/api/exams/${i.exam}`, data: () => ({ confirmacao: "EXCLUIR" }), intruder: 404 },
  { route: "/api/exams/[id]/file", method: "get", url: (i) => `/api/exams/${i.exam}/file`, intruder: 404 },
  { route: "/api/exams/[id]/read", method: "post", url: (i) => `/api/exams/${i.exam}/read`, intruder: 404 },
  { route: "/api/shared-report/exam", method: "post", url: () => "/api/shared-report/exam", data: (i) => ({ token: "inventado", examId: i.exam }), intruder: 404, anonymous: 404 },
  { route: "/api/report-links", method: "get", url: (i) => `/api/report-links?patientId=${i.patient}`, intruder: 404 },
  { route: "/api/report-links", method: "post", url: () => "/api/report-links", data: (i) => ({ patientId: i.patient, end: today }), intruder: 404 },
  { route: "/api/report-links/[id]", method: "delete", url: (i) => `/api/report-links/${i.link}`, intruder: 404 },
  // Pública de propósito: sem o token, ninguém vê nada, logado ou não.
  { route: "/api/shared-report", method: "post", url: () => "/api/shared-report", data: (i) => ({ token: i.link }), intruder: 404, anonymous: 404 },
  { route: "/api/records", method: "post", url: () => "/api/records", data: (i) => ({ patientId: i.patient, type: "banho", offset: 0 }), intruder: 404 },
  { route: "/api/records/[id]", method: "delete", url: (i) => `/api/records/${i.record}`, intruder: 404 },
  { route: "/api/patients/[id]/quick-types", method: "put", url: (i) => `/api/patients/${i.patient}/quick-types`, data: () => ({ types: [] }), intruder: 404 },
  { route: "/api/doses", method: "get", url: (i) => `/api/doses?patientId=${i.patient}&offset=0`, intruder: 404 },
  { route: "/api/doses", method: "post", url: () => "/api/doses", data: (i) => ({ medicationId: i.medication, day: today, time: "08:00", offset: 0 }), intruder: 404 },
  { route: "/api/doses/[id]", method: "delete", url: (i) => `/api/doses/${i.dose}`, intruder: 404 },
  // Cada pessoa só muda a própria aparência.
  { route: "/api/preferences", method: "put", url: () => "/api/preferences", data: () => ({ theme: "dark" }), intruder: 200 },
  { route: "/api/export", method: "get", url: () => "/api/export", intruder: 200 },
  { route: "/api/trash/[entity]/[id]", method: "post", url: (i) => `/api/trash/patients/${i.patient}`, intruder: 404 },
  { route: "/api/trash/[entity]/[id]", method: "delete", url: (i) => `/api/trash/patients/${i.patient}`, data: () => ({ confirmacao: "EXCLUIR" }), intruder: 404 },
  // Rotas sem dado de usuário.
  { route: "/api/tags", method: "get", url: () => "/api/tags", intruder: 200 },
  { route: "/api/tags", method: "post", url: () => "/api/tags", intruder: 410, anonymous: 410 },
  { route: "/api/tags/[id]", method: "put", url: () => "/api/tags/x", intruder: 410 },
  { route: "/api/tags/[id]", method: "delete", url: () => "/api/tags/x", intruder: 410 },
  { route: "/api/dev/erro-teste", method: "get", url: () => "/api/dev/erro-teste", intruder: 500, anonymous: 404 },
];

const send = (request: APIRequestContext, attack: Attack, ids: Ids) =>
  request[attack.method](attack.url(ids), {
    ...(attack.data && { data: attack.data(ids) }),
    ...(attack.multipart && { multipart: attack.multipart(ids) }),
  });

async function seedOwner(owner: Page): Promise<Ids> {
  await login(owner, newEmail("vitima"));
  const patient = await createPatient(owner, `${SECRET}paciente`);
  const note = await createNote(owner, patient, `${SECRET}detalhe`, `${SECRET}hora`);
  await createMedication(owner, patient, `${SECRET}remedio`);
  const noteData = await (await owner.request.get(`/api/notes/${note}`)).json();
  const medications = await (await owner.request.get(`/api/medications?patientId=${patient}`)).json();
  const appointment = await owner.request.post("/api/appointments", {
    data: { patientId: patient, date: "2027-01-10", time: "10:00", specialty: `${SECRET}consulta` },
  });
  expect(appointment.status()).toBe(201);
  expect((await owner.request.put(`/api/medications/${medications[0].id}`, { data: { reminderTimes: ["08:00"] } })).ok()).toBe(true);
  expect((await owner.request.post("/api/doses", { data: { medicationId: medications[0].id, day: today, time: "08:00", offset: 0 } })).status()).toBe(201);
  const [dose] = await (await owner.request.get(`/api/doses?patientId=${patient}&offset=0`)).json();
  const record = await owner.request.post("/api/records", {
    data: { patientId: patient, type: "intercorrencia", text: `${SECRET}registro`, offset: 0 },
  });
  expect(record.status()).toBe(201);
  const link = await owner.request.post("/api/report-links", { data: { patientId: patient, end: today } });
  expect(link.status()).toBe(201);
  const exam = await owner.request.post("/api/exams", { multipart: examForm(patient, `${SECRET}exame`) });
  expect(exam.status()).toBe(201);
  return { exam: (await exam.json()).id, link: (await link.json()).id, record: (await record.json()).id, dose: dose.given.id, patient, note, hourly: noteData.hourlyNotes[0].id, medication: medications[0].id, appointment: (await appointment.json()).id };
}

/** Os dados do dono como estão no banco, sem a auditoria (que cresce a cada exportação). */
const snapshot = async (owner: Page) => (await (await owner.request.get("/api/export")).json()).patients;

test("nenhuma rota entrega ou altera dado de outro usuário, nem atende sem login", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  const ids = await seedOwner(owner);
  const before = await snapshot(owner);

  const intruder = await (await browser.newContext()).newPage();
  await login(intruder, newEmail("atacante"));
  const anonymous = await (await browser.newContext()).newPage();

  const results: string[] = [];
  const expected: string[] = [];
  for (const attack of ATTACKS) {
    const name = `${attack.method.toUpperCase()} ${attack.route}`;
    const asIntruder = await send(intruder.request, attack, ids);
    const asAnonymous = await send(anonymous.request, attack, ids);
    results.push(`${name}: ${asIntruder.status()} / ${asAnonymous.status()}`);
    expected.push(`${name}: ${attack.intruder} / ${attack.anonymous ?? 401}`);
    for (const response of [asIntruder, asAnonymous]) {
      expect(await response.text(), name).not.toContain(SECRET);
    }
  }
  expect(results).toEqual(expected);
  expect(await snapshot(owner)).toEqual(before);
});

test("nenhuma página mostra dado de outro usuário", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  const ids = await seedOwner(owner);
  const paths = [
    "/patients",
    "/dashboard",
    "/lixeira",
    "/medications",
    "/mais",
    `/patients/${ids.patient}`,
    `/patients/${ids.patient}/acesso`,
    `/patients/${ids.patient}/notes/new`,
    `/patients/${ids.patient}/notes/${ids.note}`,
    `/patients/${ids.patient}/notes/${ids.note}/edit`,
  ];

  const intruder = await (await browser.newContext()).newPage();
  await login(intruder, newEmail("curioso"));
  const anonymous = await (await browser.newContext()).newPage();

  for (const page of [intruder, anonymous]) {
    for (const path of paths) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByText(SECRET), path).toHaveCount(0);
      expect(await page.content(), path).not.toContain(SECRET);
    }
  }
});
