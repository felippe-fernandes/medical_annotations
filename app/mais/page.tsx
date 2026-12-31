import { NameForm } from "@/components/account/NameForm";
import { ThemePicker } from "@/components/account/ThemePicker";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { ReplayTourButton } from "@/components/tour/ReplayTourButton";
import { Page, PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";
import { currentTheme } from "@/lib/db/preferences";
import { activePatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { isPlatformOwner } from "@/lib/admin/owner";
import { Activity, ChevronRight, CircleHelp, Download, FileText, Trash2 } from "lucide-react";
import Link from "next/link";

const row = "flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted";

export default async function MorePage() {
  const user = await requireUser();
  const patients = await prisma.patient.findMany({
    where: activePatient(user.id, "parente"),
    orderBy: { createdAt: "desc" },
    select: { id: true, nome: true },
  });

  return (
    <Page>
      <PageHeader title="Mais" />

      {patients.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Relatórios (PDF e resumo com IA)</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {patients.map((patient) => (
              <li key={patient.id}>
                <Link href={`/patients/${patient.id}#relatorios`} className={row}>
                  <FileText aria-hidden className="size-6 text-primary" />
                  <span className="min-w-0 flex-1 break-words">{patient.nome}</span>
                  <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="overflow-hidden rounded-xl border border-border bg-card">
        <li>
          <Link href="/ajuda" className={row}>
            <CircleHelp aria-hidden className="size-6 text-primary" />
            <span className="flex-1">
              Ajuda
              <span className="block text-sm text-muted-foreground">Como anotar, gerar relatórios e recuperar o que sumiu</span>
            </span>
            <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
          </Link>
        </li>
      </ul>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Seus dados</h2>
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          <li>
            <Link href="/lixeira" className={row}>
              <Trash2 aria-hidden className="size-6 text-muted-foreground" />
              <span className="flex-1">
                Lixeira
                <span className="block text-sm text-muted-foreground">Ver e restaurar o que foi excluído</span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <a href="/api/export" download className={row}>
              <Download aria-hidden className="size-6 text-muted-foreground" />
              <span className="flex-1">
                Exportar meus dados (JSON)
                <span className="block text-sm text-muted-foreground">Baixa uma cópia de tudo</span>
              </span>
            </a>
          </li>
        </ul>
      </section>

      {isPlatformOwner(user) && (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          <li>
            <Link href="/admin/ambiente" className={row}>
              <Activity aria-hidden className="size-6 text-muted-foreground" />
              <span className="flex-1">
                Ambiente
                <span className="block text-sm text-muted-foreground">Banco, variáveis e integrações deste deploy</span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
            </Link>
          </li>
        </ul>
      )}

      <ThemePicker initial={await currentTheme()} />

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Sua conta</h2>
        <p className="break-words text-muted-foreground">{user.email}</p>
        <NameForm name={user.name} />
        <ReplayTourButton />
        <SignOutButton block />
      </section>
    </Page>
  );
}
