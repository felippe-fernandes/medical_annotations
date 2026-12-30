import { audited, type AuditEntity } from "@/lib/db/audit";
import { activeNote, activePatient, anyPatient, ehDaPessoa, ownPatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { removeFile } from "@/lib/storage/r2";
import { format } from "date-fns";

export const TRASH_KINDS = ["patients", "notes", "hourly", "medications"] as const;
export type TrashKind = (typeof TRASH_KINDS)[number];

export const PURGE_CONFIRMATION = "EXCLUIR";

export interface TrashItem {
  kind: TrashKind;
  id: string;
  title: string;
  detail: string;
  deletedAt: string;
  /** Excluir de vez é só de quem criou o paciente. */
  podeApagar: boolean;
}

export type TrashResult = "ok" | "not_found" | "forbidden" | "conflict";

const trashed = { deletedAt: { not: null } };

/** Um item só aparece na lixeira se os pais estiverem ativos; senão volta junto com o pai. */
const inTrash = {
  patients: (userId: string) => ({ ...anyPatient(userId, "admin"), ...trashed }),
  notes: (userId: string) => ({ ...trashed, patient: activePatient(userId, "admin") }),
  hourly: (userId: string) => ({ ...trashed, dailyNote: activeNote(userId, "admin") }),
  medications: (userId: string) => ({ ...trashed, patient: activePatient(userId, "admin") }),
};

const entities: Record<TrashKind, AuditEntity> = {
  patients: "patient",
  notes: "daily_note",
  hourly: "hourly_note",
  medications: "medication",
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export async function listTrash(userId: string): Promise<TrashItem[]> {
  const [patients, notes, hourly, medications] = await Promise.all([
    prisma.patient.findMany({
      where: inTrash.patients(userId),
      include: { _count: { select: { dailyNotes: true, medications: true } } },
    }),
    prisma.dailyNote.findMany({
      where: inTrash.notes(userId),
      include: { patient: { select: { nome: true, userId: true } }, _count: { select: { hourlyNotes: true } } },
    }),
    prisma.hourlyNote.findMany({
      where: inTrash.hourly(userId),
      include: { dailyNote: { select: { data: true, patient: { select: { nome: true, userId: true } } } } },
    }),
    prisma.medication.findMany({
      where: inTrash.medications(userId),
      include: { patient: { select: { nome: true, userId: true } } },
    }),
  ]);

  const items: TrashItem[] = [
    ...patients.map((p) => ({
      kind: "patients" as const,
      id: p.id,
      title: `Paciente: ${p.nome}`,
      detail: `Junto: ${plural(p._count.dailyNotes, "anotação", "anotações")} e ${plural(p._count.medications, "medicamento", "medicamentos")}`,
      deletedAt: p.deletedAt!.toISOString(),
      podeApagar: ehDaPessoa(userId, p),
    })),
    ...notes.map((n) => ({
      kind: "notes" as const,
      id: n.id,
      title: `Anotação de ${format(n.data, "dd/MM/yyyy")}`,
      detail: `${n.patient.nome}. Junto: ${plural(n._count.hourlyNotes, "registro por horário", "registros por horário")}`,
      deletedAt: n.deletedAt!.toISOString(),
      podeApagar: ehDaPessoa(userId, n.patient),
    })),
    ...hourly.map((h) => ({
      kind: "hourly" as const,
      id: h.id,
      title: `Registro das ${h.hora}`,
      detail: `${h.dailyNote.patient.nome}, anotação de ${format(h.dailyNote.data, "dd/MM/yyyy")}`,
      deletedAt: h.deletedAt!.toISOString(),
      podeApagar: ehDaPessoa(userId, h.dailyNote.patient),
    })),
    ...medications.map((m) => ({
      kind: "medications" as const,
      id: m.id,
      title: `Medicamento: ${m.nome}`,
      detail: `${m.patient.nome}. Junto: o histórico de alterações`,
      deletedAt: m.deletedAt!.toISOString(),
      podeApagar: ehDaPessoa(userId, m.patient),
    })),
  ];

  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function restoreFromTrash(userId: string, kind: TrashKind, id: string): Promise<TrashResult> {
  if (kind === "notes") {
    const note = await prisma.dailyNote.findFirst({ where: { id, ...inTrash.notes(userId) } });
    if (!note) return "not_found";

    // Uma anotação por paciente por dia: não restaurar por cima de outra criada depois.
    const startOfDay = new Date(note.data);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(note.data);
    endOfDay.setHours(23, 59, 59, 999);
    const sameDay = await prisma.dailyNote.findFirst({
      where: { patientId: note.patientId, deletedAt: null, data: { gte: startOfDay, lte: endOfDay } },
    });
    if (sameDay) return "conflict";
  } else if (!(await findTrashed(userId, kind, id))) {
    return "not_found";
  }

  const data = { deletedAt: null };
  await audited<{ id: string }>(userId, "restore", entities[kind], (tx) => {
    if (kind === "patients") return tx.patient.update({ where: { id }, data });
    if (kind === "notes") return tx.dailyNote.update({ where: { id }, data });
    if (kind === "hourly") return tx.hourlyNote.update({ where: { id }, data });
    return tx.medication.update({ where: { id }, data });
  });
  return "ok";
}

/** Exclusão definitiva: só o que já está na lixeira, e o banco apaga os filhos junto. */
export async function purgeFromTrash(userId: string, kind: TrashKind, id: string): Promise<TrashResult> {
  if (!(await findTrashed(userId, kind, id))) return "not_found";
  // Ser admin não basta: excluir de vez é só de quem criou o paciente.
  const own = await prisma.patient.findFirst({ where: { ...ownPatient(userId), ...patientOf(kind, id) }, select: { id: true } });
  if (!own) return "forbidden";

  // O banco apaga as linhas dos exames junto, mas não os arquivos no bucket.
  if (kind === "patients") {
    const exams = await prisma.exam.findMany({ where: { patientId: id, deletedAt: null }, select: { fileKey: true } });
    for (const exam of exams) await removeFile(exam.fileKey);
  }

  const where = { id, ...trashed };
  await audited<{ id: string }>(userId, "purge", entities[kind], (tx) => {
    if (kind === "patients") return tx.patient.delete({ where });
    if (kind === "notes") return tx.dailyNote.delete({ where });
    if (kind === "hourly") return tx.hourlyNote.delete({ where });
    return tx.medication.delete({ where });
  });
  return "ok";
}

/** O paciente a que o item pertence. */
function patientOf(kind: TrashKind, id: string) {
  if (kind === "patients") return { id };
  if (kind === "notes") return { dailyNotes: { some: { id } } };
  if (kind === "hourly") return { dailyNotes: { some: { hourlyNotes: { some: { id } } } } };
  return { medications: { some: { id } } };
}

function findTrashed(userId: string, kind: TrashKind, id: string): Promise<{ id: string } | null> {
  if (kind === "patients") return prisma.patient.findFirst({ where: { id, ...inTrash.patients(userId) } });
  if (kind === "notes") return prisma.dailyNote.findFirst({ where: { id, ...inTrash.notes(userId) } });
  if (kind === "hourly") return prisma.hourlyNote.findFirst({ where: { id, ...inTrash.hourly(userId) } });
  return prisma.medication.findFirst({ where: { id, ...inTrash.medications(userId) } });
}
