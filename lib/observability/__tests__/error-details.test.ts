/**
 * @jest-environment node
 */
import { Prisma } from "@prisma/client";
import { COLUMNS, errorDetails, maskMessage, TABLES } from "../error-details";
import { routePattern, scrubSentryEvent } from "../scrub";
import { readdirSync } from "fs";
import { join } from "path";

const PERSONAL = ["Maria", "Sintética", "maria", "exemplo.test", "90000", "Dipirona", "febre", "senha123", "ep-host", "tokenSecreto"];
const nothingPersonal = (text: string) => PERSONAL.forEach((secret) => expect(text).not.toContain(secret));

const known = (code: string, message: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: "6", meta });

it("a lista de tabelas e colunas é a do schema", () => {
  const models = Prisma.dmmf.datamodel.models;
  expect(TABLES).toEqual(Object.fromEntries(models.map((m) => [m.name, m.dbName ?? m.name])));
  const columns = models.flatMap((m) => m.fields.filter((f) => f.kind !== "object").map((f) => f.dbName ?? f.name));
  expect([...COLUMNS].sort()).toEqual([...new Set(columns)].sort());
});

it("o erro do limite de tentativas chega com código, tabela e operação, e a frase inteira", () => {
  const error = known(
    "P2024",
    "\nInvalid `prisma.rateLimit.findMany()` invocation:\n\n\nTimed out fetching a new connection from the connection pool. More info: http://pris.ly/d/connection-pool (Current connection pool timeout: 10, connection limit: 5)",
    { modelName: "RateLimit", connection_limit: 5, timeout: 10 }
  );
  expect(errorDetails(error)).toEqual({ codigo: "P2024", modelo: "RateLimit", tabela: "rate_limit", operacao: "findMany" });
  expect(maskMessage(error.message)).toBe(
    "prisma.rateLimit.findMany: Timed out fetching a new connection from the connection pool. More info: … (Current connection pool timeout: 10, connection limit: 5)"
  );
});

it.each([
  ["Server has closed the connection.", "Server has closed the connection."],
  ["The table `public.rate_limit` does not exist in the current database.", "The table `public.rate_limit` does not exist in the current database."],
  ["Unique constraint failed on the fields: (`key`)", "Unique constraint failed on the fields: (`key`)"],
  ["Can't reach database server at `ep-host.neon.tech:5432`", "Can’t reach database server at `…`"],
  ["Resend respondeu 422", "Resend respondeu 422"],
])("mensagem de biblioteca passa: %s", (message, expected) => {
  expect(maskMessage(message)).toBe(expected);
});

it.each([
  "Maria Sintética tomou Dipirona e teve febre",
  'failed to save "Maria Sintética" (maria.sintetica@exemplo.test, (11) 90000-0000)',
  "connect ECONNREFUSED postgresql://maria:senha123@ep-host.neon.tech/neondb",
  "Unexpected token M, \"Maria Sintética\"... is not valid JSON",
  "Cannot read properties of undefined (reading 'Maria')",
  "token tokenSecreto expired for maria",
  "value 'Maria Sintética sem fechar aspas",
])("dado pessoal não passa: %s", (message) => {
  nothingPersonal(maskMessage(message));
});

it("de um erro de validação do Prisma não saem os argumentos da chamada", () => {
  const message =
    '\nInvalid `prisma.dailyNote.create()` invocation:\n\n{\n  data: {\n    descricao: "Maria teve febre",\n+   patientId: String\n  }\n}\n\nArgument `patientId` is missing.';
  expect(maskMessage(message)).toBe("prisma.dailyNote.create: Argument `patientId` is missing.");
  nothingPersonal(maskMessage(message));
});

it("do meta só saem nomes do schema", () => {
  expect(errorDetails(known("P2002", "x", { modelName: "User", target: ["email"] }))).toEqual({
    codigo: "P2002", modelo: "User", tabela: "user", coluna: "email",
  });
  const odd = known("P2010", "x", { code: "42P01", message: "Maria", table: "Maria", column: "Maria Sintética" });
  expect(errorDetails(odd)).toEqual({ codigo: "P2010", sqlstate: "42P01" });
  expect(errorDetails({ code: "Maria Sintética" })).toEqual({});
});

it("o evento que sai tem o código e a tabela, e nada da pessoa", () => {
  const error = known("P2025", "\nInvalid `prisma.rateLimit.update()` invocation:\n\n\nAn operation failed because it depends on one or more records that were required but not found. Record to update not found.", { modelName: "RateLimit" });
  const event = {
    event_id: "1",
    user: { id: "u1", email: "maria.sintetica@exemplo.test" },
    extra: { nome: "Maria Sintética" },
    tags: { rota: "auth:limite-de-tentativas" },
    exception: { values: [{ type: error.name, value: error.message }] },
  };
  const sent = scrubSentryEvent(event, { originalException: error });
  expect(sent.tags).toEqual({ rota: "auth:limite-de-tentativas", codigo: "P2025", modelo: "RateLimit", tabela: "rate_limit", operacao: "update" });
  expect(sent.exception.values[0].value).toContain("Record to update not found.");
  nothingPersonal(JSON.stringify(sent));
});

it("falha da Groq: saem status, código, tipo, contagens e modelo; a frase fica mascarada", () => {
  const message = "Request too large for model `openai/gpt-oss-120b` in organization `org_sintetica` on tokens per minute (TPM): Limit 8000, Requested 12345.";
  const error = Object.assign(new Error(`413 ${message}`), {
    status: 413,
    error: { error: { message, type: "tokens", code: "rate_limit_exceeded" } },
  });
  const event = {
    tags: { rota: "/api/ai/resumo", modelo_ia: "openai/gpt-oss-120b" },
    exception: { values: [{ type: "Error", value: error.message }] },
  };
  const sent = scrubSentryEvent(event, { originalException: error });
  expect(sent.tags).toEqual({
    rota: "/api/ai/resumo", modelo_ia: "openai/gpt-oss-120b", status: "413",
    codigo: "rate_limit_exceeded", tipo: "tokens", janela: "TPM", limite: "8000", pedido: "12345",
  });
  expect(JSON.stringify(sent)).not.toContain("org_sintetica");
});

it("rótulo com cara de texto digitado não vira etiqueta", () => {
  const error = { status: 400, error: { error: { code: "Maria Sintética", type: "febre alta", message: "Maria Sintética" } } };
  expect(errorDetails(error)).toEqual({ status: "400" });
  expect(errorDetails({ status: "UNAUTHORIZED" })).toEqual({});
});

it("linha de mensagem lida como linha de pilha não passa", () => {
  const frames = [
    { filename: "/var/task/.next/server/chunks/3063.js", function: "Object.g [as consume]", lineno: 223, colno: 5 },
    { filename: "node:internal/process/task_queues", function: "processTicksAndRejections", lineno: 105 },
    // O que o leitor de pilha faz com "Maria teve febre at night".
    { filename: "Maria teve febre", function: "?" },
    { filename: "were required but Maria was not found.", function: "Maria Sintética, febre", lineno: 1 },
  ];
  const sent = scrubSentryEvent({ exception: { values: [{ type: "Error", value: "x", stacktrace: { frames } }] } });
  expect(sent.exception.values[0].stacktrace.frames.map((f: { filename: string }) => f.filename)).toEqual([
    "/var/task/.next/server/chunks/3063.js",
    "node:internal/process/task_queues",
  ]);
  nothingPersonal(JSON.stringify(sent));
});

it("toda pasta de rota do app aparece com o nome no padrão da rota", () => {
  const folders = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !["__tests__", "fonts"].includes(entry.name))
      .flatMap((entry) => [entry.name, ...folders(join(dir, entry.name))]);
  for (const name of new Set(folders(join(process.cwd(), "app")))) {
    expect(routePattern(`/${name}`)).toBe(`/${name}`);
  }
  expect(routePattern("/patients/cm5abc123/notes/xyz?x=1")).toBe("/patients/:id/notes/:id");
});
