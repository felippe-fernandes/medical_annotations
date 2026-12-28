/**
 * Lado do navegador: em jsdom o endereço é localhost, que nunca é produção.
 */
const init = jest.fn();
const identifyCall = jest.fn();
const captureCall = jest.fn();

jest.mock("posthog-js", () => ({
  __esModule: true,
  default: { init, identify: identifyCall, capture: captureCall, reset: jest.fn() },
}));

const original = { ...process.env };
const load = () => {
  jest.resetModules();
  return require("../client") as typeof import("../client");
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_x";
  delete process.env.NEXT_PUBLIC_POSTHOG_TESTE;
});
afterAll(() => {
  process.env = original;
});

it.each([undefined, "production"])("em localhost com APP_ENV=%s nem inicializa", async (appEnv) => {
  process.env.NEXT_PUBLIC_APP_ENV = appEnv ?? "";
  const client = load();
  client.identify("usuario-1");
  client.capture("paciente_criado");
  client.pageview("/patients");
  await settle();

  expect(init).not.toHaveBeenCalled();
  expect(captureCall).not.toHaveBeenCalled();
});

it("com o interruptor envia marcado, anônimo e sem identify", async () => {
  process.env.NEXT_PUBLIC_APP_ENV = "";
  process.env.NEXT_PUBLIC_POSTHOG_TESTE = "1";
  const client = load();
  client.identify("usuario-1");
  client.capture("paciente_criado");
  await settle();

  expect(identifyCall).not.toHaveBeenCalled();
  expect(captureCall).toHaveBeenCalledTimes(1);
  const beforeSend = init.mock.calls[0][1].before_send;
  expect(beforeSend({ event: "paciente_criado", properties: {} }).properties).toMatchObject({
    ambiente: "local",
    $process_person_profile: false,
  });
});
