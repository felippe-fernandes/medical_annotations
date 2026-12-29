import { StartDailyNote } from "@/components/notes/StartDailyNote";
import { LastNote, PatientAge } from "@/components/patients/PatientMeta";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { requireUser } from "@/lib/auth/session";
import { SharedBadge } from "@/components/patients/SharedBadge";
import { acompanhantes, activePatient, comAcesso, compartilhamento, pode } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { ChevronRight, Pill, Plus, Users } from "lucide-react";
import Link from "next/link";

export default async function PatientsPage() {
  const user = await requireUser();

  const patients = await prisma.patient.findMany({
    where: activePatient(user.id, "parente"),
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nome: true,
      dataNascimento: true,
      userId: true,
      ...comAcesso(user.id),
      _count: { select: { dailyNotes: { where: { deletedAt: null } }, members: acompanhantes } },
      // Basta para achar a de hoje, mesmo havendo algumas marcadas para depois.
      dailyNotes: { where: { deletedAt: null }, orderBy: { data: "desc" }, take: 10, select: { id: true, data: true } },
      medications: { where: { deletedAt: null, ativo: true }, orderBy: { createdAt: "asc" }, select: { id: true, nome: true } },
    },
  });

  const add = (
    <Button asChild variant="outline">
      <Link href="/patients/new">
        <Plus aria-hidden />
        Novo paciente
      </Link>
    </Button>
  );

  return (
    <Page>
      <PageHeader title="Pacientes" actions={patients.length > 0 ? add : undefined} />

      {patients.length === 0 ? (
        <EmptyState icon={Users} title="Nenhum paciente ainda" action={add}>
          Cadastre quem você cuida para começar a anotar.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {patients.map((patient) => {
            const notes = patient.dailyNotes.map((n) => ({ id: n.id, day: n.data.toISOString().slice(0, 10) }));
            const count = patient._count.dailyNotes;
            const meds = patient.medications;

            return (
              <li key={patient.id}>
                <Card className="space-y-3">
                  <Link href={`/patients/${patient.id}`} className="flex min-h-11 items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block break-words text-xl font-bold">{patient.nome}</span>
                      <span className="block text-muted-foreground">
                        <PatientAge birth={patient.dataNascimento?.toISOString().slice(0, 10) ?? null} />
                      </span>
                      <SharedBadge shared={compartilhamento(user.id, patient)} />
                    </span>
                    <span className="flex shrink-0 items-center font-semibold text-primary">
                      Abrir
                      <ChevronRight aria-hidden className="size-5" />
                    </span>
                  </Link>

                  <div className="space-y-1">
                    <p className="font-semibold">
                      <LastNote days={notes.map((n) => n.day)} />
                    </p>
                    <p className="text-muted-foreground">
                      {count} {count === 1 ? "anotação" : "anotações"} no total
                    </p>
                    <p className="flex gap-2">
                      <Pill aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 break-words">
                        {meds.length === 0
                          ? "Nenhum medicamento em uso"
                          : `${meds.length} em uso: ${meds.map((m) => m.nome).join(", ")}`}
                      </span>
                    </p>
                  </div>

                  <StartDailyNote patientId={patient.id} notes={notes} podeAnotar={pode(user.id, "cuidadora", patient)} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
