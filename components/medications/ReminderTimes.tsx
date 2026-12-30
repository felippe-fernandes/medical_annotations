"use client";

import { Button } from "@/components/ui/button";
import { TimeField } from "@/components/ui/DateTimeFields";
import { inputClass } from "@/components/ui/field";
import { MAX_TIMES } from "@/lib/doses";
import { Plus, X } from "lucide-react";

export interface ReminderRow {
  /** Só para a lista: remover uma linha não pode passar o texto dela para a de baixo. */
  id: string;
  value: string;
}

export function ReminderTimes({ rows, onChange }: { rows: ReminderRow[]; onChange: (rows: ReminderRow[]) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Lembrete (opcional)</legend>
      <p className="text-sm text-muted-foreground">
        Cada horário aparece no Início como dose a dar. Sem horário, sem lembrete. O celular não recebe notificação.
      </p>
      {rows.map((row, index) => (
        <div key={row.id} className="flex items-start gap-2">
          <div className="flex-1">
            <TimeField
              aria-label={`Horário ${index + 1}`}
              value={row.value}
              onChange={(value) => onChange(rows.map((r) => (r.id === row.id ? { ...r, value } : r)))}
              className={inputClass}
            />
          </div>
          <Button variant="outline" onClick={() => onChange(rows.filter((r) => r.id !== row.id))}>
            <X aria-hidden />
            Tirar
            <span className="sr-only"> o horário {index + 1}</span>
          </Button>
        </div>
      ))}
      {rows.length < MAX_TIMES && (
        <Button variant="outline" onClick={() => onChange([...rows, { id: crypto.randomUUID(), value: "" }])}>
          <Plus aria-hidden />
          Adicionar horário
        </Button>
      )}
    </fieldset>
  );
}
