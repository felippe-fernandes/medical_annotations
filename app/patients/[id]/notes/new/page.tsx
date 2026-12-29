import { DailyNoteForm } from "@/components/notes/DailyNoteForm";
import { Page, PageHeader } from "@/components/ui/page";
import { activePatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";

export default async function NewNotePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const patient = await prisma.patient.findFirst({
    where: { id, ...activePatient(user.id, "cuidadora") },
    include: { dailyNotes: { where: { deletedAt: null }, select: { id: true, data: true } } },
  });

  if (!patient) {
    notFound();
  }

  return (
    <Page className="pb-0">
      <PageHeader back={{ href: `/patients/${id}`, label: patient.nome }} title="Anotar o dia" />
      <DailyNoteForm
        patientId={id}
        existing={patient.dailyNotes.map((note) => ({ id: note.id, day: note.data.toISOString().slice(0, 10) }))}
      />
    </Page>
  );
}
