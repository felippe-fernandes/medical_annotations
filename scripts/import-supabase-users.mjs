#!/usr/bin/env node
/**
 * Copia os usuários do Supabase Auth para o Better Auth, mantendo id, e-mail, confirmação
 * e o hash bcrypt da senha. Lê a origem numa transação READ ONLY.
 *
 *   SOURCE_DATABASE_URL=<Supabase> TARGET_DATABASE_URL=<Neon> node scripts/import-supabase-users.mjs
 *
 * Sem --apply não grava nada: só mostra o que faria. Pode rodar quantas vezes quiser,
 * porque nunca altera usuário ou senha que já existem no destino. Imprime só contagens:
 * e-mail, id e hash nunca vão para a tela nem para arquivo.
 */
import { Prisma, PrismaClient } from "@prisma/client";

const apply = process.argv.includes("--apply");
const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.TARGET_DATABASE_URL;

if (!sourceUrl || !targetUrl) {
  console.error("Defina SOURCE_DATABASE_URL (Supabase) e TARGET_DATABASE_URL (Neon).");
  process.exit(2);
}

class Stop extends Error {}

async function readSupabase() {
  const source = new PrismaClient({ datasourceUrl: sourceUrl });
  try {
    return await source.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
        const providers = await tx.$queryRawUnsafe(
          "SELECT provider, count(*)::int AS total FROM auth.identities GROUP BY provider"
        );
        // to_jsonb para as colunas que só existem em versões mais novas do Supabase.
        const users = await tx.$queryRawUnsafe(`
          SELECT u.id::text AS id, lower(u.email) AS email, u.encrypted_password AS hash,
                 u.email_confirmed_at AS confirmed, u.created_at AS "createdAt", u.updated_at AS "updatedAt",
                 to_jsonb(u) ->> 'deleted_at' AS deleted,
                 (to_jsonb(u) ->> 'banned_until')::timestamptz > now() AS banned,
                 (to_jsonb(u) ->> 'is_anonymous')::boolean AS anonymous
          FROM auth.users u`);
        return { providers, users };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 120_000 }
    );
  } finally {
    await source.$disconnect();
  }
}

async function main() {
  const { providers, users } = await readSupabase();

  const external = providers.filter((p) => p.provider !== "email");
  if (external.length) {
    throw new Stop(
      `há login por outro provedor (${external.map((p) => `${p.provider}: ${p.total}`).join(", ")}). ` +
        "Este script só trata e-mail e senha. Nada foi gravado."
    );
  }

  const importable = users.filter((u) => u.email && !u.deleted && !u.banned && !u.anonymous);
  const count = (label, total) => console.log(`${label}: ${total}`);
  count("usuários no Supabase", users.length);
  count("ignorados (excluídos, bloqueados, anônimos ou sem e-mail)", users.length - importable.length);
  count("sem senha (vão precisar usar 'Esqueci minha senha')", importable.filter((u) => !u.hash).length);
  count("sem e-mail confirmado (vão precisar confirmar antes de entrar)", importable.filter((u) => !u.confirmed).length);

  const target = new PrismaClient({ datasourceUrl: targetUrl });
  try {
    await target.$transaction(
      async (tx) => {
        const existing = await tx.user.findMany({ select: { id: true, email: true } });
        const idByEmail = new Map(existing.map((u) => [u.email, u.id]));
        const ids = new Set(existing.map((u) => u.id));

        const clashes = importable.filter((u) => idByEmail.has(u.email) && idByEmail.get(u.email) !== u.id);
        if (clashes.length) {
          throw new Stop(
            `${clashes.length} e-mail(s) já existem no destino com outro id (alguém se cadastrou antes da ` +
              "importação?). Nada foi gravado."
          );
        }

        const withPassword = new Set(
          (await tx.account.findMany({ where: { providerId: "credential" }, select: { userId: true } })).map(
            (a) => a.userId
          )
        );
        const newUsers = importable.filter((u) => !ids.has(u.id));
        const newPasswords = importable.filter((u) => u.hash && !withPassword.has(u.id));
        count("usuários a criar", newUsers.length);
        count("já existiam", importable.length - newUsers.length);
        count("senhas a copiar", newPasswords.length);

        const owners = await tx.patient.findMany({ select: { userId: true }, distinct: ["userId"] });
        const known = new Set([...ids, ...importable.map((u) => u.id)]);
        const orphans = owners.filter((p) => !known.has(p.userId)).length;
        count("donos de paciente no destino", owners.length);
        if (orphans) {
          throw new Stop(`${orphans} dono(s) de paciente não estão entre os usuários. Nada foi gravado.`);
        }

        if (!apply) return console.log("\nSimulação: nada foi gravado. Repita com --apply para importar.");

        for (const u of newUsers) {
          await tx.user.create({
            data: {
              id: u.id,
              name: "",
              email: u.email,
              emailVerified: Boolean(u.confirmed),
              createdAt: u.createdAt ?? undefined,
              updatedAt: u.updatedAt ?? undefined,
            },
          });
        }
        for (const u of newPasswords) {
          await tx.account.create({
            data: {
              id: `credential-${u.id}`,
              accountId: u.id,
              providerId: "credential",
              userId: u.id,
              password: u.hash,
            },
          });
        }
        console.log("\nImportação concluída.");
      },
      { timeout: 120_000 }
    );
  } finally {
    await target.$disconnect();
  }
}

try {
  await main();
} catch (error) {
  // A mensagem do Prisma pode conter a URL ou dados: só o código e o tipo saem.
  const detail = error instanceof Stop ? error.message : (error?.code ?? error?.errorCode ?? error?.name ?? "erro");
  console.error(`Importação interrompida: ${detail}`);
  process.exitCode = 1;
}
