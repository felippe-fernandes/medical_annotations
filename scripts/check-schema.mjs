#!/usr/bin/env node
/**
 * Trava do build de Production. SOMENTE LEITURA: LIMIT 0 não lê linha nenhuma, e a
 * conferência de usuários só conta ids.
 *
 * Se o banco ainda não tem as colunas que este código usa, o build falha e a Vercel
 * mantém no ar o deploy anterior, em vez de publicar um app que quebra em toda tela.
 * Ele nunca aplica migration.
 */
import { PrismaClient } from "@prisma/client";

if (process.env.VERCEL_ENV !== "production") process.exit(0);

// Sem estas, ninguém entra (ou ninguém cria conta e recupera a senha).
const missing = ["BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "RESEND_API_KEY", "EMAIL_FROM"].filter(
  (name) => !process.env[name]
);
if (missing.length) {
  console.error(
    `[schema] faltam variáveis de Production: ${missing.join(", ")}. ` +
      "Build cancelado; o deploy anterior continua no ar. Veja docs/migracao-neon.md."
  );
  process.exit(1);
}

const probes = [
  'SELECT "deletedAt" FROM patients LIMIT 0',
  'SELECT "deletedAt" FROM daily_notes LIMIT 0',
  'SELECT "deletedAt" FROM hourly_notes LIMIT 0',
  'SELECT "deletedAt" FROM medications LIMIT 0',
  "SELECT id FROM audit_logs LIMIT 0",
  'SELECT id, email, "emailVerified" FROM "user" LIMIT 0',
  "SELECT id FROM session LIMIT 0",
  "SELECT id, password FROM account LIMIT 0",
  "SELECT id FROM verification LIMIT 0",
  "SELECT id FROM rate_limit LIMIT 0",
  'SELECT "createdById", "updatedById" FROM daily_notes LIMIT 0',
  'SELECT "createdById" FROM hourly_notes LIMIT 0',
  'SELECT "changedById" FROM medication_changes LIMIT 0',
  "SELECT id FROM daily_note_versions LIMIT 0",
  "SELECT id FROM patient_members LIMIT 0",
  "SELECT theme FROM user_preferences LIMIT 0",
  "SELECT version FROM tour_progress LIMIT 0",
  "SELECT id FROM appointments LIMIT 0",
  "SELECT id FROM appointment_events LIMIT 0",
  'SELECT "reminderTimes" FROM medications LIMIT 0',
  "SELECT id FROM medication_doses LIMIT 0",
  'SELECT "quickTypes" FROM patients LIMIT 0',
  "SELECT id FROM quick_records LIMIT 0",
  "SELECT id FROM medication_stocks LIMIT 0",
  "SELECT id FROM report_links LIMIT 0",
  'SELECT "examIds" FROM report_links LIMIT 0',
  'SELECT id, "fileKey", results, "deletedAt" FROM exams LIMIT 0',
  'SELECT alergias, condicoes, "medicoReferencia", "contatoNome", "contatoRelacao", "contatoTelefone" FROM patients LIMIT 0',
];

// Paciente cujo dono não existe no Better Auth: o dono não conseguiria vê-lo.
const orphanPatients = `
  SELECT count(*)::int AS total FROM patients p
  WHERE NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = p."userId")`;

const prisma = new PrismaClient();
try {
  for (const probe of probes) await prisma.$queryRawUnsafe(probe);
  const [{ total }] = await prisma.$queryRawUnsafe(orphanPatients);
  if (total > 0) {
    console.error(
      `[schema] ${total} paciente(s) sem usuário no Better Auth: rode a importação de usuários antes ` +
        "de publicar. Build cancelado; o deploy anterior continua no ar. Veja docs/migracao-neon.md."
    );
    process.exitCode = 1;
  } else {
    console.log("[schema] banco compatível com este código");
  }
} catch {
  console.error(
    "[schema] o banco de produção ainda não tem as migrations deste código (ou não respondeu). " +
      "Build cancelado; o deploy anterior continua no ar. Veja docs/migracao-neon.md."
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
