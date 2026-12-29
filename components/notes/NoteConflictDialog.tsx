"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { humorOf } from "@/lib/humor";
import type { NoteFields } from "@/lib/noteDraft";

const ROWS: { key: keyof NoteFields; label: string; show: (value: any) => string }[] = [
  { key: "data", label: "Dia", show: (day: string) => day.split("-").reverse().join("/") },
  { key: "humor", label: "Humor", show: (humor: string) => humorOf(Number(humor))?.label ?? "" },
  { key: "horaAcordou", label: "Acordou", show: String },
  { key: "horaDormiu", label: "Dormiu", show: String },
  { key: "tags", label: "O que marcou o dia", show: (tags: string[]) => tags.join(", ") },
  { key: "detalhesExtras", label: "Observações", show: String },
];

/** Mostra o que está salvo de diferente antes de a pessoa decidir qual versão fica. */
export function NoteConflictDialog({
  saved,
  mine,
  onClose,
  onUseSaved,
  onOverwrite,
}: {
  saved: NoteFields;
  mine: NoteFields;
  onClose: () => void;
  onUseSaved: () => void;
  onOverwrite: () => void;
}) {
  const different = ROWS.filter(({ key }) => JSON.stringify(saved[key]) !== JSON.stringify(mine[key]));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Esta anotação mudou"
        description="O seu texto ainda não foi salvo."
        keepOpen
        footer={
          <>
            <Button variant="outline" onClick={onUseSaved}>
              Usar a que está salva
            </Button>
            <Button variant="destructive" onClick={onOverwrite}>
              Salvar a minha por cima
            </Button>
          </>
        }
      >
        <h3 className="mb-2 font-bold">Como está salva agora</h3>
        <dl className="space-y-3">
          {different.map(({ key, label, show }) => (
            <div key={key}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="whitespace-pre-wrap break-words">{show(saved[key]) || "Sem preencher"}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
