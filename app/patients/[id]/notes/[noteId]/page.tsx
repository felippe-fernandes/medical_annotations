import { parseDateToLocal } from "@/lib/dateUtils";
import { Logo } from "@/components/layout/Logo";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, Clock, Edit, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

const humorEmojis = ["😢", "😟", "😐", "🙂", "😄"];
const humorLabels = ["Muito Ruim", "Ruim", "Neutro", "Bom", "Muito Bom"];

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string; noteId: string }>;
}) {
  const { id, noteId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const note = await prisma.dailyNote.findUnique({
    where: { id: noteId },
    include: {
      patient: true,
      hourlyNotes: {
        where: { deletedAt: null },
        orderBy: { hora: 'asc' }
      },
    },
  });

  if (!note || note.patientId !== id) {
    notFound();
  }

  if (note.patient.userId !== user.id || note.deletedAt || note.patient.deletedAt) {
    notFound();
  }

  const isEmpty = !note.horaDormiu && !note.horaAcordou && !note.humor &&
    !note.detalhesExtras && note.tags.length === 0 && note.hourlyNotes.length === 0;

  return (
    <div className="min-h-screen bg-slate-900">
      <div className="max-w-2xl mx-auto p-4">
        <div className="mb-4">
          <Logo />
        </div>

        <div className="flex items-center gap-3 mb-6">
          <Link
            href={`/patients/${id}`}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <ArrowLeft size={24} />
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-slate-100">
              {format(parseDateToLocal(note.data), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </h1>
            <p className="text-sm text-slate-500">{note.patient.nome}</p>
          </div>
          <Link
            href={`/patients/${id}/notes/${noteId}/edit`}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <Edit size={20} />
          </Link>
          <DeleteButton
            itemType="note"
            itemId={noteId}
            itemName={format(parseDateToLocal(note.data), "dd/MM/yyyy")}
            redirectTo={`/patients/${id}`}
          />
        </div>

        {isEmpty ? (
          <div className="bg-slate-800 rounded-lg shadow p-8 text-center mb-6">
            <Edit size={48} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-300 mb-2 text-lg">Anotação sem informações</p>
            <p className="text-slate-500 text-sm mb-4">
              Clique no ícone de edição acima para adicionar informações sobre este dia
            </p>
            <Link
              href={`/patients/${id}/notes/${noteId}/edit`}
              className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Edit size={20} />
              Adicionar Informações
            </Link>
          </div>
        ) : (
          <>
            {/* Main Card */}
            <div className="bg-slate-800 rounded-lg shadow p-6 mb-6">
              {/* Tags */}
              {note.tags && note.tags.length > 0 && (
                <div className="mb-6 pb-6 border-b border-slate-700">
                  <p className="text-sm text-slate-500 mb-3">Tags</p>
                  <div className="flex flex-wrap gap-2">
                    {note.tags.map((tag: any, index: number) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-3 py-1 bg-blue-600 text-white rounded-full text-sm"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Sono */}
              {(note.horaDormiu || note.horaAcordou) && (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {note.horaAcordou && (
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-amber-950 rounded-lg">
                        <Sun size={24} className="text-amber-400" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Acordou</p>
                        <p className="text-lg font-semibold text-slate-100">{note.horaAcordou}</p>
                      </div>
                    </div>
                  )}
                  {note.horaDormiu && (
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-indigo-950 rounded-lg">
                        <Moon size={24} className="text-indigo-400" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Dormiu</p>
                        <p className="text-lg font-semibold text-slate-100">{note.horaDormiu}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mood */}
              {note.humor && (
                <div className="mb-6">
                  <p className="text-sm text-slate-500 mb-2">Humor</p>
                  <div className="flex items-center gap-3">
                    <span className="text-4xl">{humorEmojis[note.humor - 1]}</span>
                    <span className="text-lg font-medium text-slate-100">
                      {humorLabels[note.humor - 1]}
                    </span>
                  </div>
                </div>
              )}

              {/* Extra Details */}
              {note.detalhesExtras && (
                <div>
                  <p className="text-sm text-slate-500 mb-2">Detalhes</p>
                  <p className="text-slate-300 whitespace-pre-wrap">{note.detalhesExtras}</p>
                </div>
              )}
            </div>

            {/* Hourly Notes */}
            {note.hourlyNotes.length > 0 && (
              <div className="bg-slate-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <Clock size={20} />
                    Registros por Hora
                  </h2>
                </div>

                <div className="space-y-3">
                  {note.hourlyNotes.map((hourlyNote: any) => (
                    <div
                      key={hourlyNote.id}
                      className="p-4 bg-slate-900 rounded-lg"
                    >
                      <p className="text-sm font-medium text-blue-400 mb-1">
                        {hourlyNote.hora}
                      </p>
                      <p className="text-slate-300">{hourlyNote.descricao}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
