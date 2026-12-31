/** O que a página Ambiente mostra. Só nomes, presença e contagens: nunca o valor de nada. */

export type Light = "ok" | "warn" | "bad";

type Env = Record<string, string | undefined>;

export interface SettingGroup {
  name: string;
  variables: { name: string; present: boolean }[];
  light: Light;
  note?: string;
}

const GROUPS: { name: string; variables: string[]; missing: Light; effect: string }[] = [
  { name: "Essencial", variables: ["DATABASE_URL", "DIRECT_URL", "BETTER_AUTH_SECRET", "BETTER_AUTH_URL", "NEXT_PUBLIC_APP_URL", "PLATFORM_OWNER_EMAIL"], missing: "bad", effect: "O app ou o login não funcionam direito." },
  { name: "Resend (e-mail)", variables: ["RESEND_API_KEY", "EMAIL_FROM"], missing: "bad", effect: "Confirmação e recuperação de senha não saem." },
  { name: "Groq (IA)", variables: ["GROQ_API_KEY"], missing: "warn", effect: "Resumo com IA e leitura de exame ficam desligados." },
  { name: "R2 (exames)", variables: ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"], missing: "warn", effect: "Envio e abertura de exames ficam desligados." },
  { name: "Sentry (erros)", variables: ["NEXT_PUBLIC_SENTRY_DSN"], missing: "warn", effect: "Erros não são registrados fora dos logs." },
  { name: "PostHog (uso)", variables: ["NEXT_PUBLIC_POSTHOG_KEY", "NEXT_PUBLIC_POSTHOG_HOST"], missing: "warn", effect: "Eventos de uso não são enviados." },
];

export function settingGroups(env: Env): SettingGroup[] {
  return GROUPS.map((group) => {
    const variables = group.variables.map((name) => ({ name, present: !!env[name]?.trim() }));
    if (variables.every((variable) => variable.present)) return { name: group.name, variables, light: "ok" };
    // Por decisão, só produção envia eventos de uso.
    if (group.name.startsWith("PostHog") && env.VERCEL_ENV !== "production") {
      return { name: group.name, variables, light: "ok", note: "Desligado fora de produção, de propósito." };
    }
    return { name: group.name, variables, light: group.missing, note: group.effect };
  });
}

/** Só o servidor da connection string: nunca usuário, senha, banco ou parâmetros. */
export function databaseHost(url: string | undefined): string {
  try {
    return new URL(url ?? "").hostname || "não identificado";
  } catch {
    return "não identificado";
  }
}

export interface Table {
  table: string;
  columns: string[];
}

interface Model {
  name: string;
  dbName?: string | null;
  fields: readonly { name: string; dbName?: string | null; kind: string }[];
}

/** As tabelas e colunas que o código usa, tiradas do schema do Prisma. */
export const expectedTables = (models: readonly Model[]): Table[] =>
  models.map((model) => ({
    table: model.dbName ?? model.name,
    columns: model.fields.filter((field) => field.kind !== "object").map((field) => field.dbName ?? field.name),
  }));

/** O que o código espera e o banco não tem: sinal de migration esquecida. */
export function missingFromDatabase(expected: Table[], existing: { table_name: string; column_name: string }[]): string[] {
  const present = new Set(existing.map((row) => `${row.table_name}.${row.column_name}`));
  const tables = new Set(existing.map((row) => row.table_name));
  return expected.flatMap(({ table, columns }) =>
    tables.has(table) ? columns.filter((column) => !present.has(`${table}.${column}`)).map((column) => `coluna ${table}.${column}`) : [`tabela ${table}`]
  );
}
