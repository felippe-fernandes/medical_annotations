import { comAcesso, pode } from "@/lib/db/scope";
import { GerarResumoIAButton } from "@/components/ai/GenerateIASummaryButton";
import { PatientAge } from "@/components/patients/PatientMeta";
import { MedicationsManager } from "@/components/medications/MedicationsManager";
import { NotesFilterView } from "@/components/notes/NotesFilterView";
import { StartDailyNote } from "@/components/notes/StartDailyNote";
import { ExportPDFButton } from "@/components/pdf/ExportPDFButton";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { Calendar } from "lucide-react";
import { notFound, redirect } from "next/navigation";

export default async function PatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      ...comAcesso(user.id),
      dailyNotes: {
        where: { deletedAt: null },
        orderBy: { data: 'desc' },
        include: {
          hourlyNotes: {
            where: { deletedAt: null },
            orderBy: { hora: 'asc' }
          },
        }
      },
    },
  });

  if (!patient) {
    notFound();
  }

  if (!pode(user.id, "parente", patient) || patient.deletedAt) {
    notFound();
  }

  return (
    <Page>
      <PageHeader
        back={{ href: "/patients", label: "Pacientes" }}
        title={patient.nome}
        subtitle={<PatientAge birth={patient.dataNascimento?.toISOString().slice(0, 10) ?? null} />}
      />

        <StartDailyNote
          patientId={id}
          notes={patient.dailyNotes.map((note) => ({ id: note.id, day: note.data.toISOString().slice(0, 10) }))}
        />

        <section id="relatorios" aria-labelledby="titulo-relatorios" className="space-y-2">
          <h2 id="titulo-relatorios" className="text-lg font-bold">
            Relatórios para o médico
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">
          <ExportPDFButton
            patient={{
              nome: patient.nome,
              dataNascimento: patient.dataNascimento,
              dailyNotes: patient.dailyNotes.map((note: any) => ({
                id: note.id,
                data: note.data,
                horaDormiu: note.horaDormiu,
                horaAcordou: note.horaAcordou,
                humor: note.humor,
                detalhesExtras: note.detalhesExtras,
                tags: note.tags,
                hourlyNotes: note.hourlyNotes.map((hn: any) => ({
                  hora: hn.hora,
                  descricao: hn.descricao,
                })),
              })),
            }}
          />
            <GerarResumoIAButton
              patientId={id}
              patientName={patient.nome}
              notes={patient.dailyNotes.map((note) => ({ day: note.data.toISOString().slice(0, 10), tags: note.tags }))}
            />
          </div>
          {patient.dailyNotes.length === 0 && (
            <p className="text-muted-foreground">Ficam disponíveis depois da primeira anotação.</p>
          )}
        </section>

        {/* Medications */}
        <div>
          <MedicationsManager patientId={id} />
        </div>

        {/* Daily Notes */}
        {patient.dailyNotes.length === 0 ? (
          <EmptyState icon={Calendar} title="Nenhuma anotação ainda">
            Toque em “Anotar hoje” para registrar o primeiro dia.
          </EmptyState>
        ) : (
          <NotesFilterView
            patientId={id}
            dailyNotes={patient.dailyNotes.map((note: any) => ({
              id: note.id,
              data: note.data,
              horaDormiu: note.horaDormiu,
              horaAcordou: note.horaAcordou,
              humor: note.humor,
              detalhesExtras: note.detalhesExtras,
              tags: note.tags,
              hourlyNotes: note.hourlyNotes.map((hn: any) => ({
                hora: hn.hora,
                descricao: hn.descricao,
              })),
            }))}
          />
        )}

      <section aria-labelledby="perigo" className="mt-10 space-y-3 rounded-xl border border-destructive p-4">
        <h2 id="perigo" className="text-lg font-bold text-destructive">
          Zona de perigo
        </h2>
        <p>Excluir manda o paciente, as anotações e os medicamentos para a lixeira. Dá para restaurar depois.</p>
        <DeleteButton itemType="patient" itemId={patient.id} itemName={patient.nome} redirectTo="/patients" />
      </section>
    </Page>
  );
}
