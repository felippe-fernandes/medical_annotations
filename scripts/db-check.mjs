#!/usr/bin/env node
/**
 * Conferência SOMENTE LEITURA de um banco, ou de origem x destino.
 *
 *   SOURCE_DATABASE_URL=... node scripts/db-check.mjs
 *   SOURCE_DATABASE_URL=... TARGET_DATABASE_URL=... node scripts/db-check.mjs [--ignore tabela_a,tabela_b]
 *
 * Imprime, por tabela do schema public: linhas, maior updatedAt/createdAt, hash dos ids
 * e hash do conteúdo. Nunca imprime conteúdo. Roda numa transação READ ONLY, então o
 * próprio banco recusa qualquer escrita. A coluna "deletedAt" fica fora do hash para que
 * um banco sem ela (origem) seja comparável com um já migrado (destino).
 *
 * Sai com 0 se tudo bate, 1 se há diferença, 2 em erro de uso ou de conexão.
 */
import { Prisma, PrismaClient } from "@prisma/client";

const quote = (name) => `"${name.replaceAll('"', '""')}"`;

async function snapshot(url) {
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Precisa ser o primeiro comando da transação.
        await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
        await tx.$executeRawUnsafe("SET LOCAL TimeZone = 'UTC'");

        const columns = await tx.$queryRawUnsafe(`
          SELECT c.table_name, c.column_name
          FROM information_schema.columns c
          JOIN information_schema.tables t USING (table_schema, table_name)
          WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
            AND c.table_name <> '_prisma_migrations'
          ORDER BY c.table_name`);

        const tables = new Map();
        for (const { table_name, column_name } of columns) {
          if (!tables.has(table_name)) tables.set(table_name, new Set());
          tables.get(table_name).add(column_name);
        }

        const result = new Map();
        for (const [table, cols] of tables) {
          const time = cols.has("updatedAt") ? "updatedAt" : cols.has("createdAt") ? "createdAt" : null;
          const key = `${cols.has("id") ? "t.id::text" : "t::text"} COLLATE "C"`;
          const [row] = await tx.$queryRawUnsafe(`
            SELECT count(*)::text AS rows,
                   ${time ? `max(t.${quote(time)})::text` : "NULL"} AS latest,
                   md5(coalesce(string_agg(${key}, ',' ORDER BY ${key}), '')) AS ids,
                   md5(coalesce(string_agg(md5((to_jsonb(t) - 'deletedAt')::text), ',' ORDER BY ${key}), '')) AS content
            FROM public.${quote(table)} AS t`);
          result.set(table, row);
        }
        return result;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 30_000, timeout: 300_000 }
    );
  } finally {
    await prisma.$disconnect();
  }
}

function print(label, data) {
  console.log(`\n== ${label}`);
  console.table(
    Object.fromEntries(
      [...data].map(([table, r]) => [table, { linhas: Number(r.rows), ultimo: r.latest ?? "-", ids: r.ids, conteudo: r.content }])
    )
  );
}

function differences(source, target, ignored) {
  const problems = [];
  for (const table of new Set([...source.keys(), ...target.keys()])) {
    if (ignored.has(table)) continue;
    const a = source.get(table);
    const b = target.get(table);
    if (!b) problems.push(`${table}: existe na origem e não no destino (${a.rows} linhas)`);
    else if (!a) {
      // Tabela nova criada por migration aditiva: só é aceitável vazia.
      if (b.rows !== "0") problems.push(`${table}: só existe no destino e tem ${b.rows} linhas`);
    } else {
      for (const field of ["rows", "latest", "ids", "content"]) {
        if (a[field] !== b[field]) problems.push(`${table}.${field}: origem=${a[field]} destino=${b[field]}`);
      }
    }
  }
  return problems;
}

const sourceUrl = process.env.SOURCE_DATABASE_URL;
const targetUrl = process.env.TARGET_DATABASE_URL;
const ignoreAt = process.argv.indexOf("--ignore");
const ignored = new Set(ignoreAt > -1 ? (process.argv[ignoreAt + 1] ?? "").split(",").filter(Boolean) : []);

if (!sourceUrl) {
  console.error("Defina SOURCE_DATABASE_URL (e TARGET_DATABASE_URL para comparar).");
  process.exit(2);
}

try {
  const source = await snapshot(sourceUrl);
  print("origem", source);
  if (targetUrl) {
    const target = await snapshot(targetUrl);
    print("destino", target);
    const problems = differences(source, target, ignored);
    if (problems.length) {
      console.error(`\nDIFERENTE (${problems.length}):\n- ${problems.join("\n- ")}`);
      process.exit(1);
    }
    console.log("\nIDÊNTICO: contagens, ids e conteúdo batem.");
  }
} catch (error) {
  // A mensagem do Prisma pode conter a URL: só o código e o tipo saem.
  console.error(`Falha na conferência: ${error?.code ?? error?.errorCode ?? error?.name ?? "erro"}`);
  if (process.env.DB_CHECK_DEBUG) console.error(error);
  process.exit(2);
}
