import { comAcesso, pode } from "@/lib/db/scope";
import { DailyNoteForm } from "@/components/notes/DailyNoteForm";
import { Page, PageHeader } from "@/components/ui/page";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

export default async function EditNotePage({
  params,
}: {
  params: Promise<{ id: string; noteId: string }>;
}) {
  const { id, noteId } = await params;

  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const note = await prisma.dailyNote.findUnique({
    where: { id: noteId },
    include: {
      patient: { include: comAcesso(user.id) },
      hourlyNotes: {
        where: { deletedAt: null },
        orderBy: { hora: 'asc' },
      },
    },
  });

  if (!note || note.patientId !== id) {
    notFound();
  }

  if (!pode(user.id, "cuidadora", note.patient) || note.deletedAt || note.patient.deletedAt) {
    notFound();
  }

  return (
    <Page className="pb-0">
      <PageHeader
        back={{ href: `/patients/${id}/notes/${noteId}`, label: "Voltar" }}
        title="Editar anotação"
        subtitle={note.patient.nome}
      />
      <DailyNoteForm
        patientId={id}
        initialData={{
          id: note.id,
          data: note.data,
          horaDormiu: note.horaDormiu,
          horaAcordou: note.horaAcordou,
          humor: note.humor,
          detalhesExtras: note.detalhesExtras,
          tags: note.tags,
          hourlyNotes: note.hourlyNotes,
          updatedAt: note.updatedAt,
        }}
      />
    </Page>
  );
}
