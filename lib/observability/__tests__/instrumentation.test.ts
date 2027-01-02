/**
 * @jest-environment node
 */
import * as Sentry from "@sentry/nextjs";
import { register } from "@/instrumentation";

jest.mock("@sentry/nextjs", () => ({ init: jest.fn() }));

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
afterEach(() => {
  process.env.NEXT_PUBLIC_SENTRY_DSN = dsn;
});

it("liga o Sentry no servidor sem os ganchos de tracing e com a limpeza de dados", async () => {
  process.env.NEXT_PUBLIC_SENTRY_DSN = "https://publica@exemplo.test/1";

  await register();

  expect(Sentry.init).toHaveBeenCalledWith(
    expect.objectContaining({ enableRuntimeChannelInjection: false, sendDefaultPii: false, beforeSend: expect.any(Function) })
  );
});
