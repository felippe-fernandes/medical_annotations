import { Page, PageHeader } from "@/components/ui/page";
import { settingGroups, type Light } from "@/lib/admin/environment";
import { isPlatformOwner } from "@/lib/admin/owner";
import { getUser } from "@/lib/auth/session";
import { databaseReport } from "@/lib/db/environment";
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const LIGHTS = {
  ok: { word: "OK", icon: CircleCheck, color: "text-success" },
  warn: { word: "Atenção", icon: TriangleAlert, color: "text-warning" },
  bad: { word: "Problema", icon: CircleX, color: "text-destructive" },
};

/** A cor nunca vai sozinha: o ícone e a palavra dizem o mesmo. */
function Status({ light }: { light: Light }) {
  const { word, icon: Icon, color } = LIGHTS[light];
  return (
    <span className={`flex shrink-0 items-center gap-1.5 text-sm font-semibold ${color}`}>
      <Icon aria-hidden className="size-5" />
      {word}
    </span>
  );
}

function Section({ title, light, children }: { title: string; light: Light; children: React.ReactNode }) {
  return (
    <section data-testid="secao" className="space-y-2 border-t border-border pt-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <Status light={light} />
      </div>
      {children}
    </section>
  );
}

/** Do que este deploy está realmente ligado. Só o dono; para os demais a página não existe. */
export default async function EnvironmentPage() {
  if (!isPlatformOwner(await getUser())) notFound();

  const database = await databaseReport();
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  const databaseLight: Light = database.missing?.length === 0 ? "ok" : "bad";

  return (
    <Page>
      <PageHeader title="Ambiente" />
      <p className="text-muted-foreground">Só leitura. Mostra nomes e contagens, nunca valores.</p>

      <Section title="Deploy" light={process.env.VERCEL_ENV ? "ok" : "warn"}>
        <p>Ambiente: {process.env.VERCEL_ENV ?? "local"}</p>
        <p className="break-all">Branch: {process.env.VERCEL_GIT_COMMIT_REF ?? "não informado"}</p>
        <p>Release: {sha ?? "não informado"}</p>
      </Section>

      <Section title="Banco" light={databaseLight}>
        <p className="break-all">Servidor: {database.host}</p>
        {database.missing === null && <p>Não consegui ler o banco. O código do erro está no Sentry.</p>}
        {database.missing?.length === 0 && <p>Todas as tabelas e colunas que o código usa existem.</p>}
        {!!database.missing?.length && (
          <>
            <p>Falta migration. O código usa e o banco não tem:</p>
            <ul className="list-disc pl-5">
              {database.missing.map((item) => (
                <li key={item} className="break-all">{item}</li>
              ))}
            </ul>
          </>
        )}
      </Section>

      {settingGroups(process.env).map((group) => (
        <Section key={group.name} title={group.name} light={group.light}>
          {group.note && <p>{group.note}</p>}
          <ul className="space-y-1 text-sm">
            {group.variables.map((variable) => (
              <li key={variable.name} className="flex justify-between gap-3">
                <span className="min-w-0 break-all font-mono">{variable.name}</span>
                <span className="shrink-0 text-muted-foreground">{variable.present ? "presente" : "ausente"}</span>
              </li>
            ))}
          </ul>
        </Section>
      ))}

      <Section title="Contagens" light={database.counts.some((count) => count.value === null) ? "warn" : "ok"}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {database.counts.map((count) => (
            <div key={count.label}>
              <dt className="text-sm text-muted-foreground">{count.label}</dt>
              <dd className="text-2xl font-bold">{count.value ?? "indisponível"}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">Sem o que está na lixeira.</p>
      </Section>
    </Page>
  );
}
