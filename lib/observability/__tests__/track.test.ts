/**
 * @jest-environment node
 */
const captured: any[] = [];
let host = "medical-notes.felippefernandes.com";

jest.mock("next/headers", () => ({ headers: async () => new Map([["host", host]]) }));
jest.mock("next/server", () => ({ after: (task: () => Promise<void>) => void task() }));
jest.mock("posthog-node", () => ({
  PostHog: class {
    captureImmediate = async (event: unknown) => void captured.push(event);
    shutdown = async () => {};
  },
}));

import { track } from "../server";

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const original = { ...process.env };

beforeEach(() => {
  captured.length = 0;
  host = "medical-notes.felippefernandes.com";
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_x";
  delete process.env.NEXT_PUBLIC_APP_ENV;
  delete process.env.NEXT_PUBLIC_POSTHOG_TESTE;
});
afterAll(() => {
  process.env = original;
});

it("em produção envia o id opaco e marca o ambiente", async () => {
  process.env.NEXT_PUBLIC_APP_ENV = "production";
  track("usuario-1", "paciente_criado");
  await settle();

  expect(captured).toEqual([
    { distinctId: "usuario-1", event: "paciente_criado", properties: { ambiente: "production" } },
  ]);
});

it("fora de produção não envia", async () => {
  track("usuario-1", "paciente_criado");
  process.env.NEXT_PUBLIC_APP_ENV = "production";
  host = "medical-git-develop.vercel.app";
  track("usuario-1", "paciente_criado");
  await settle();

  expect(captured).toEqual([]);
});

it("no modo de teste não leva o id do usuário nem cria perfil", async () => {
  process.env.NEXT_PUBLIC_POSTHOG_TESTE = "1";
  host = "medical-git-develop.vercel.app";
  track("usuario-1", "paciente_criado");
  await settle();

  expect(captured).toEqual([
    {
      distinctId: "teste:anonimo",
      event: "paciente_criado",
      properties: { ambiente: "local", $process_person_profile: false },
    },
  ]);
  expect(JSON.stringify(captured)).not.toContain("usuario-1");
});
