import { authorNames, signature } from "@/lib/db/authors";
import { comAcesso, pode } from "@/lib/db/scope";
import { parseDateToLocal } from "@/lib/dateUtils";
import { recordSelect, toEntries } from "@/lib/db/records";
import { RecordList } from "@/components/records/RecordList";
import { HumorFace } from "@/components/humor/HumorFace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Moon, Pencil, Sun } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export default async function NoteDetailPage({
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
        orderBy: { hora: 'asc' }
      },
    },
  });

  if (!note || note.patientId !== id) {
    notFound();
  }

  if (!pode(user.id, "parente", note.patient) || note.deletedAt || note.patient.deletedAt) {
    notFound();
  }

  const isEmpty = !note.horaDormiu && !note.horaAcordou && !note.humor &&
    !note.detalhesExtras && note.tags.length === 0 && note.hourlyNotes.length === 0;

  const stat = "space-y-0.5";
  const label = "flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4";
  const editHref = `/patients/${id}/notes/${noteId}/edit`;
  const podeAnotar = pode(user.id, "cuidadora", note.patient);
  const names = await authorNames(id, [note.createdById, note.updatedById, ...note.hourlyNotes.map((h) => h.createdById)]);
  const author = signature(user.id, note.createdById, names);
  const dayRecords = await prisma.quickRecord.findMany({
    where: { patientId: id, deletedAt: null, day: note.data.toISOString().slice(0, 10) },
    orderBy: [{ time: "asc" }, { createdAt: "asc" }],
    select: recordSelect,
  });
  const records = toEntries(
    dayRecords,
    { id: user.id, podeAnotar, admin: pode(user.id, "admin", note.patient) },
    dayRecords.length ? await authorNames(id, dayRecords.map((r) => r.authorId)) : new Map()
  );
  const editor = note.updatedById !== note.createdById ? signature(user.id, note.updatedById, names) : undefined;
  const signed = [author && `Anotado por ${author}`, editor && `${author ? "última" : "Última"} edição de ${editor}`]
    .filter(Boolean)
    .join(", ");

  return (
    <Page>
      <PageHeader
        back={{ href: `/patients/${id}`, label: note.patient.nome }}
        title={format(parseDateToLocal(note.data), "d 'de' MMMM 'de' yyyy", { locale: ptBR })}
        subtitle={<span className="block first-letter:uppercase">{format(parseDateToLocal(note.data), "EEEE", { locale: ptBR })}</span>}
      />

      {signed && <p className="text-muted-foreground">{signed}</p>}

      {isEmpty ? (
        <EmptyState
          icon={Pencil}
          title="Anotação sem informações"
          action={
            podeAnotar ? (
              <Button asChild size="lg">
                <Link href={editHref}>Adicionar informações</Link>
              </Button>
            ) : undefined
          }
        >
          O dia {format(parseDateToLocal(note.data), "dd/MM")} está criado, mas nada foi preenchido.
        </EmptyState>
      ) : (
        <>
          {podeAnotar && (
            <Button asChild size="lg" block>
              <Link href={editHref}>
                <Pencil aria-hidden />
                Editar anotação
              </Link>
            </Button>
          )}

          <Card>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-3">
              <div className={stat}>
                <dt className={label}>Humor</dt>
                <dd className="text-lg font-bold">
                  {note.humor ? <HumorFace value={note.humor} iconClassName="size-9" /> : "Sem registro"}
                </dd>
              </div>
              <div className={stat}>
                <dt className={label}>
                  <Sun aria-hidden />
                  Acordou
                </dt>
                <dd className="text-3xl font-bold tabular-nums">{note.horaAcordou ?? "–"}</dd>
              </div>
              <div className={stat}>
                <dt className={label}>
                  <Moon aria-hidden />
                  Dormiu
                </dt>
                <dd className="text-3xl font-bold tabular-nums">{note.horaDormiu ?? "–"}</dd>
              </div>
            </dl>
          </Card>

          {note.tags.length > 0 && (
            <section aria-label="Marcações" className="flex flex-wrap gap-2">
              {note.tags.map((tag: string) => (
                <Badge key={tag} tone="primary">
                  {tag}
                </Badge>
              ))}
            </section>
          )}

          {note.detalhesExtras && (
            <section className="space-y-1">
              <h2 className="text-lg font-bold">Observações</h2>
              <p className="whitespace-pre-wrap break-words">{note.detalhesExtras}</p>
            </section>
          )}

          {note.hourlyNotes.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-lg font-bold">Registros por horário</h2>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {note.hourlyNotes.map((hourlyNote) => (
                  <li key={hourlyNote.id} className="flex gap-3 p-3">
                    <span className="font-bold tabular-nums">{hourlyNote.hora}</span>
                    <span className="min-w-0 break-words">
                      {hourlyNote.descricao}
                      {signature(user.id, hourlyNote.createdById, names) && (
                        <span className="block text-sm text-muted-foreground">
                          {signature(user.id, hourlyNote.createdById, names)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {records.length > 0 && (
        <section aria-labelledby="registros-do-dia" className="space-y-2">
          <h2 id="registros-do-dia" className="text-lg font-bold">
            Registros do dia
          </h2>
          <RecordList records={records} />
        </section>
      )}

      {pode(user.id, "admin", note.patient) && (
        <div className="pt-6">
          <DeleteButton
            itemType="note"
            itemId={noteId}
            itemName={format(parseDateToLocal(note.data), "dd/MM/yyyy")}
            redirectTo={`/patients/${id}`}
          />
        </div>
      )}
    </Page>
  );
}
