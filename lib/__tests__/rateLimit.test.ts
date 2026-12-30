/**
 * @jest-environment node
 */
jest.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: jest.fn(), rateLimit: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) } },
}));
jest.mock("@/lib/observability/server", () => ({ captureError: jest.fn() }));

import { consume } from "@/lib/auth/rate-limit";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";

const queryRaw = prisma.$queryRaw as unknown as jest.Mock;

const rule = { window: 60, max: 5 };

beforeEach(() => jest.clearAllMocks());

it("o banco decide: dentro do limite passa, acima devolve quanto esperar", async () => {
  const last = BigInt(Date.now());
  queryRaw.mockResolvedValueOnce([{ count: 5, last }]).mockResolvedValueOnce([{ count: 6, last }]);
  expect(await consume("a", rule)).toEqual({ allowed: true, retryAfter: null });
  const refused = await consume("a", rule);
  expect(refused.allowed).toBe(false);
  expect(refused.retryAfter).toBeGreaterThan(55);
  expect(captureError).not.toHaveBeenCalled();
});

it("com o banco falhando o pedido segue, com o erro registrado e um limite em memória", async () => {
  const error = Object.assign(new Error("Timed out"), { code: "P2024" });
  queryRaw.mockRejectedValue(error);
  const results = [];
  for (let i = 0; i < 6; i++) results.push((await consume("b", rule)).allowed);
  expect(results).toEqual([true, true, true, true, true, false]);
  expect(captureError).toHaveBeenCalledWith(error, "auth:limite-de-tentativas");
});
