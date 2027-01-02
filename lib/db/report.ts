/** O que um relatório de um período contém. Só o que entra no PDF sai do banco para o link. */
import { pickState, reportAppointments } from "@/lib/appointments";
import { noteDateRange } from "@/lib/dateUtils";
import { authorNames } from "@/lib/db/authors";
import { reportExams } from "@/lib/db/exams";
import { recordSelect, toEntries } from "@/lib/db/records";
import { pickHealth } from "@/lib/health";
import { prisma } from "@/lib/prisma";
import type { PatientData } from "@/lib/types";

export async function reportData(
  patient: { id: string; nome: string; dataNascimento: Date | null } & Parameters<typeof pickHealth>[0],
  period: { periodStart: string | null; periodEnd: string; tags: string[]; examIds: string[] },
  today: string
): Promise<PatientData> {
  const { periodStart, periodEnd, tags, examIds } = period;
  const [notes, appointments, records] = await Promise.all([
    prisma.dailyNote.findMany({
      where: {
        patientId: patient.id,
        deletedAt: null,
        data: noteDateRange(periodStart, periodEnd)!,
        ...(tags.length && { tags: { hasSome: tags } }),
      },
      orderBy: { data: "desc" },
      select: {
        id: true,
        data: true,
        horaDormiu: true,
        horaAcordou: true,
        humor: true,
        detalhesExtras: true,
        tags: true,
        hourlyNotes: { where: { deletedAt: null }, orderBy: { hora: "asc" }, select: { hora: true, descricao: true } },
      },
    }),
    prisma.appointment.findMany({ where: { patientId: patient.id } }),
    prisma.quickRecord.findMany({
      where: { patientId: patient.id, deletedAt: null, day: { ...(periodStart && { gte: periodStart }), lte: periodEnd } },
      select: recordSelect,
    }),
  ]);

  const { held, next } = reportAppointments(
    appointments.map(pickState),
    { start: periodStart ?? "0000-01-01", end: periodEnd },
    today
  );
  // Com marcações escolhidas, os registros seguem os dias que têm anotação com elas.
  const taggedDays = new Set(notes.map((note) => note.data.toISOString().slice(0, 10)));
  const names = await authorNames(patient.id, records.map((record) => record.authorId));
  const exams = await reportExams(patient.id, examIds);
  const entries = toEntries(records, { id: "", podeAnotar: false, admin: false }, names);

  return {
    nome: patient.nome,
    dataNascimento: patient.dataNascimento,
    health: pickHealth(patient),
    dailyNotes: notes,
    exams,
    appointments: next ? [...held, next] : held,
    records: entries
      .filter((record) => !tags.length || taggedDays.has(record.day))
      .map(({ type, value, value2, text, day, time, author }) => ({ type, value, value2, text, day, time, author })),
  };
}
