import { authorNames, signature } from "@/lib/db/authors";
import { comAcesso, nivelDe, pode } from "@/lib/db/scope";
import { AccessNotice } from "@/components/patients/AccessNotice";
import { AllergyAlert } from "@/components/patients/AllergyAlert";
import { HealthInfo } from "@/components/patients/HealthInfo";
import { pickHealth } from "@/lib/health";
import { PatientRecords } from "@/components/records/PatientRecords";
import { recordSelect, toEntries } from "@/lib/db/records";
import { Appointments } from "@/components/appointments/Appointments";
import { PatientDoses } from "@/components/medications/PatientDoses";
import { PatientLowStock } from "@/components/medications/LowStock";
import { pickState } from "@/lib/appointments";
import { GerarResumoIAButton } from "@/components/ai/GenerateIASummaryButton";
import { ReportLinks } from "@/components/reports/ReportLinks";
import { PatientAge } from "@/components/patients/PatientMeta";
import { MedicationsManager } from "@/components/medications/MedicationsManager";
import { NotesFilterView } from "@/components/notes/NotesFilterView";
import { Exams } from "@/components/exams/Exams";
import { StartDailyNote } from "@/components/notes/StartDailyNote";
import { ExportPDFButton } from "@/components/pdf/ExportPDFButton";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Calendar, Users } from "lucide-react";
import Link from "next/link";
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
      appointments: { include: { events: { orderBy: { createdAt: 'asc' } } } },
      records: { where: { deletedAt: null }, select: recordSelect },
    },
  });

  if (!patient) {
    notFound();
  }

  if (!pode(user.id, "parente", patient) || patient.deletedAt) {
    notFound();
  }

  const podeAnotar = pode(user.id, "cuidadora", patient);
  const admin = pode(user.id, "admin", patient);
  const names = await authorNames(id, [
    ...patient.dailyNotes.map((note) => note.createdById),
    ...patient.appointments.flatMap((a) => [a.createdById, ...a.events.map((e) => e.authorId)]),
    ...patient.records.map((record) => record.authorId),
  ]);
  const records = toEntries(patient.records, { id: user.id, podeAnotar, admin }, names);
  const appointments = patient.appointments.map((a) => ({
    ...pickState(a),
    id: a.id,
    createdAt: a.createdAt.toISOString(),
    createdBy: names.get(a.createdById) ?? null,
    events: a.events.map((e) => ({
      ...pickState(e),
      action: e.action,
      by: names.get(e.authorId) ?? null,
      at: e.createdAt.toISOString(),
    })),
  }));
  const consultDays = appointments.filter((a) => a.status === "realizada").map((a) => a.date);

  return (
    <Page>
      <PageHeader
        back={{ href: "/patients", label: "Pacientes" }}
        title={patient.nome}
        subtitle={<PatientAge birth={patient.dataNascimento?.toISOString().slice(0, 10) ?? null} />}
        actions={
          admin && (
            <Button asChild variant="outline">
              <Link href={`/patients/${id}/acesso`}>
                <Users aria-hidden />
                Quem tem acesso
              </Link>
            </Button>
          )
        }
      />

        <AllergyAlert allergies={patient.alergias} />

        <AccessNotice nivel={nivelDe(user.id, patient)} />

        <StartDailyNote
          patientId={id}
          podeAnotar={podeAnotar}
          notes={patient.dailyNotes.map((note) => ({ id: note.id, day: note.data.toISOString().slice(0, 10) }))}
        />

        <PatientLowStock patientId={id} podeEditar={podeAnotar} />

        <PatientDoses patientId={id} podeAnotar={podeAnotar} />

        <PatientRecords patientId={id} types={patient.quickTypes} records={records} podeAnotar={podeAnotar} podeEscolher={admin} />

        <Appointments patientId={id} appointments={appointments} podeAnotar={podeAnotar} />

        <HealthInfo patientId={id} info={pickHealth(patient)} podeEditar={admin} />

        <Exams patientId={id} />

        <section id="relatorios" aria-labelledby="titulo-relatorios" className="space-y-2">
          <h2 id="titulo-relatorios" className="text-lg font-bold">
            Relatórios para o médico
          </h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2">
          <ExportPDFButton
            patientId={id}
            patient={{
              appointments: appointments.map(pickState),
              health: pickHealth(patient),
              records,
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
            {podeAnotar && (
              <GerarResumoIAButton
                patientId={id}
                patientName={patient.nome}
                notes={patient.dailyNotes.map((note) => ({ day: note.data.toISOString().slice(0, 10), tags: note.tags }))}
                consultDays={consultDays}
                initialFocus={patient.summaryFocus ?? ""}
              />
            )}
          </div>
          {podeAnotar && (
            <ReportLinks
              patientId={id}
              notes={patient.dailyNotes.map((note) => ({ day: note.data.toISOString().slice(0, 10), tags: note.tags }))}
              records={records}
              appointments={appointments.map(pickState)}
              initialFocus={patient.summaryFocus ?? ""}
            />
          )}
          {!podeAnotar && <p className="text-muted-foreground">O link para o médico é gerado por quem anota.</p>}
          {patient.dailyNotes.length === 0 && (
            <p className="text-muted-foreground">
              {records.length > 0 || appointments.some((a) => a.status !== "cancelada")
                ? `O PDF já sai com o que há de registros e consultas.${podeAnotar ? " O resumo com IA fica disponível depois da primeira anotação." : ""}`
                : podeAnotar
                  ? "Ficam disponíveis depois da primeira anotação."
                  : "O PDF fica disponível depois da primeira anotação."}
            </p>
          )}
        </section>

        {/* Medications */}
        <div>
          <MedicationsManager patientId={id} podeEditar={podeAnotar} podeExcluir={admin} />
        </div>

        {/* Daily Notes */}
        {patient.dailyNotes.length === 0 ? (
          <EmptyState icon={Calendar} title="Nenhuma anotação ainda">
            {podeAnotar
              ? "Toque em “Anotar hoje” para registrar o primeiro dia."
              : "Os dias aparecem aqui quando alguém anotar."}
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
              autor: signature(user.id, note.createdById, names),
              hourlyNotes: note.hourlyNotes.map((hn: any) => ({
                hora: hn.hora,
                descricao: hn.descricao,
              })),
            }))}
          />
        )}

      {admin && (
        <section aria-labelledby="perigo" className="mt-10 space-y-3 rounded-xl border border-destructive p-4">
          <h2 id="perigo" className="text-lg font-bold text-destructive">
            Zona de perigo
          </h2>
          <p>Excluir manda o paciente, as anotações e os medicamentos para a lixeira. Dá para restaurar depois.</p>
          <DeleteButton itemType="patient" itemId={patient.id} itemName={patient.nome} redirectTo="/patients" />
        </section>
      )}
    </Page>
  );
}
