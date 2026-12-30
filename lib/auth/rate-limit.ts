/**
 * Limite de tentativas do Better Auth, no banco (em serverless a memória não é compartilhada).
 *
 * Um comando só: conta e decide de forma atômica. Se o banco falhar aqui, o pedido segue
 * (falha aberta) com um limite em memória, por instância, e o erro vai para o log e o Sentry.
 * Fechar significaria trancar para fora quem tem a senha certa por causa de uma falha num
 * contador; o login continua exigindo a senha, e sem banco ele falha de qualquer jeito.
 */
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";

export interface Rule {
  /** segundos */
  window: number;
  max: number;
}

export interface Decision {
  allowed: boolean;
  retryAfter: number | null;
}

/** As janelas configuradas são de até 60 s: o que passou disso não conta para mais nada. */
const EXPIRED_AFTER_MS = 60 * 60 * 1000;
const MEMORY_LIMIT = 5000;
const memory = new Map<string, { count: number; last: number }>();

const decide = (count: number, last: number, rule: Rule, now: number): Decision =>
  count <= rule.max
    ? { allowed: true, retryAfter: null }
    : { allowed: false, retryAfter: Math.max(1, Math.ceil((last + rule.window * 1000 - now) / 1000)) };

function consumeInMemory(key: string, rule: Rule, now: number): Decision {
  if (memory.size >= MEMORY_LIMIT) memory.clear();
  const entry = memory.get(key);
  const fresh = !entry || now - entry.last >= rule.window * 1000;
  const count = fresh ? 1 : Math.min(entry.count + 1, rule.max + 1);
  // Pedido recusado não estica a janela.
  const last = fresh || count <= rule.max ? now : entry.last;
  memory.set(key, { count, last });
  return decide(count, last, rule, now);
}

async function consumeInDatabase(key: string, rule: Rule, now: number): Promise<Decision> {
  const start = now - rule.window * 1000;
  // `max + 1` marca "recusado" sem deixar o contador crescer, e a janela só anda no pedido aceito.
  const [row] = await prisma.$queryRaw<{ count: number; last: bigint }[]>`
    INSERT INTO rate_limit (id, key, count, "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${now}::bigint)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limit."lastRequest" <= ${start}::bigint THEN 1
                   ELSE LEAST(rate_limit.count + 1, ${rule.max}::int + 1) END,
      "lastRequest" = CASE WHEN rate_limit."lastRequest" <= ${start}::bigint OR rate_limit.count < ${rule.max}::int
                           THEN ${now}::bigint ELSE rate_limit."lastRequest" END
    RETURNING count, "lastRequest" AS last`;

  // Janela nova: aproveita para apagar os contadores velhos, sem atrapalhar o pedido.
  if (row.count === 1) {
    await prisma.rateLimit
      .deleteMany({ where: { lastRequest: { lt: now - EXPIRED_AFTER_MS } } })
      .catch((error) => captureError(error, "auth:limpar-limite"));
  }
  return decide(row.count, Number(row.last), rule, now);
}

export async function consume(key: string, rule: Rule): Promise<Decision> {
  const now = Date.now();
  try {
    return await consumeInDatabase(key, rule, now);
  } catch (error) {
    await captureError(error, "auth:limite-de-tentativas");
    return consumeInMemory(key, rule, now);
  }
}
