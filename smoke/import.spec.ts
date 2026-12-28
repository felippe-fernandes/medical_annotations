/**
 * Importação dos usuários do Supabase: um schema `auth` sintético no banco descartável faz o
 * papel do Supabase (hash bcrypt $2a$, id UUID), e o app de verdade faz o login depois.
 */
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { ipHeaders, newEmail, signIn } from "./helpers";

const url = process.env.SMOKE_DATABASE_URL as string;
const db = new PrismaClient({ datasourceUrl: url });
const id = randomUUID();
const email = newEmail("importado");
const oldPassword = "senha-antiga-do-supabase";

const run = (...args: string[]) => {
  try {
    const stdout = execFileSync("node", ["scripts/import-supabase-users.mjs", ...args], {
      env: { ...process.env, SOURCE_DATABASE_URL: url, TARGET_DATABASE_URL: url },
      encoding: "utf8",
      stdio: "pipe",
    });
    return { code: 0, output: stdout };
  } catch (error: any) {
    return { code: error.status as number, output: `${error.stdout}${error.stderr}` };
  }
};

test.beforeAll(async () => {
  for (const sql of [
    "CREATE EXTENSION IF NOT EXISTS pgcrypto",
    "DROP SCHEMA IF EXISTS auth CASCADE",
    "CREATE SCHEMA auth",
    `CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, encrypted_password text,
       email_confirmed_at timestamptz, created_at timestamptz, updated_at timestamptz)`,
    "CREATE TABLE auth.identities (user_id uuid, provider text)",
  ]) {
    await db.$executeRawUnsafe(sql);
  }
  await db.$executeRawUnsafe(
    `INSERT INTO auth.users VALUES ($1::uuid, $2, crypt($3, gen_salt('bf', 10)), now(), now(), now())`,
    id,
    email,
    oldPassword
  );
  await db.$executeRawUnsafe(`INSERT INTO auth.identities VALUES ($1::uuid, 'email')`, id);
  // Um paciente que já existia, como no banco restaurado.
  await db.patient.create({ data: { userId: id, nome: "Paciente Importado Sintético" } });
});

test.afterAll(async () => {
  await db.$executeRawUnsafe("DROP SCHEMA auth CASCADE");
  await db.$disconnect();
});

test("importa mantendo id e senha, é repetível e não grava nada sem --apply", async ({ page }) => {
  const dryRun = run();
  expect(dryRun.code, dryRun.output).toBe(0);
  expect(await db.user.findUnique({ where: { id } })).toBeNull();

  const first = run("--apply");
  expect(first.code, first.output).toBe(0);
  const account = await db.account.findFirstOrThrow({ where: { userId: id } });
  expect(account.password).toMatch(/^\$2a\$/);
  for (const secret of [email, id, account.password as string]) {
    expect(dryRun.output + first.output).not.toContain(secret);
  }

  const second = run("--apply");
  expect(second.output).toContain("usuários a criar: 0");
  expect(await db.account.count({ where: { userId: id } })).toBe(1);

  const wrong = await page.request.post("/api/auth/sign-in/email", {
    headers: ipHeaders(),
    data: { email, password: "senha-errada-qualquer" },
  });
  expect(wrong.status()).toBe(401);

  await signIn(page, email, oldPassword);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Paciente Importado Sintético")).toBeVisible();
});

test("para sem gravar se houver outro provedor de login", async () => {
  await db.$executeRawUnsafe(`INSERT INTO auth.identities VALUES ($1::uuid, 'google')`, id);

  const result = run("--apply");

  expect(result.code).toBe(1);
  expect(result.output).toContain("google: 1");
});
