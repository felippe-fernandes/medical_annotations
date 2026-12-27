#!/usr/bin/env node
/**
 * Trava do build de Production. SOMENTE LEITURA (LIMIT 0 não lê linha nenhuma).
 *
 * Se o banco ainda não tem as colunas que este código usa, o build falha e a Vercel
 * mantém no ar o deploy anterior, em vez de publicar um app que quebra em toda tela.
 * Ele nunca aplica migration.
 */
import { PrismaClient } from "@prisma/client";

if (process.env.VERCEL_ENV !== "production") process.exit(0);

const probes = [
  'SELECT "deletedAt" FROM patients LIMIT 0',
  'SELECT "deletedAt" FROM daily_notes LIMIT 0',
  'SELECT "deletedAt" FROM hourly_notes LIMIT 0',
  'SELECT "deletedAt" FROM medications LIMIT 0',
  "SELECT id FROM audit_logs LIMIT 0",
];

const prisma = new PrismaClient();
try {
  for (const probe of probes) await prisma.$queryRawUnsafe(probe);
  console.log("[schema] banco compatível com este código");
} catch {
  console.error(
    "[schema] o banco de produção ainda não tem as migrations deste código (ou não respondeu). " +
      "Build cancelado; o deploy anterior continua no ar. Veja docs/migracao-neon.md."
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
