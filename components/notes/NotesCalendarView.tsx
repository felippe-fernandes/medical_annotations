"use client";

import { Button } from "@/components/ui/button";
import { parseDateToLocal } from "@/lib/dateUtils";
import { humorOf } from "@/lib/humor";
import type { DailyNote } from "@/lib/types";
import { cn } from "@/lib/utils/cn";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const WEEK_DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Cada dia com anotação é um alvo só, do tamanho da célula, com o rosto do humor ou um ponto. */
export function NotesCalendarView({ patientId, dailyNotes }: { patientId: string; dailyNotes: DailyNote[] }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const today = new Date();

  const notesByDate = useMemo(() => {
    const map = new Map<string, DailyNote[]>();
    dailyNotes.forEach((note) => {
      const key = format(parseDateToLocal(note.data), "yyyy-MM-dd");
      map.set(key, [...(map.get(key) ?? []), note]);
    });
    return map;
  }, [dailyNotes]);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(currentMonth)),
    end: endOfWeek(endOfMonth(currentMonth)),
  });

  return (
    <div className="space-y-3">
      <h3 aria-live="polite" className="text-center text-lg font-bold first-letter:uppercase">
        {format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR })}
      </h3>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" size="sm" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
          <ChevronLeft aria-hidden />
          Anterior
        </Button>
        {!isSameMonth(currentMonth, today) && (
          <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date())}>
            Este mês
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
          Próximo
          <ChevronRight aria-hidden />
        </Button>
      </div>

      {/* No celular o calendário avança sobre a margem: cada dia precisa de 44px de largura. */}
      <div className="-mx-3 rounded-xl border border-border bg-card p-0.5 sm:mx-0 sm:p-1">
        <div aria-hidden className="grid grid-cols-7 text-center text-sm font-semibold text-muted-foreground">
          {WEEK_DAYS.map((day) => (
            <span key={day} className="py-1">
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px sm:gap-0.5">
          {days.map((day) => {
            // Dia de outro mês fica em branco: não há o que confundir.
            if (!isSameMonth(day, currentMonth)) return <span key={day.toString()} />;

            const notes = notesByDate.get(format(day, "yyyy-MM-dd")) ?? [];
            const humor = humorOf(notes.find((note) => note.humor)?.humor);
            const cell = cn(
              "flex min-h-14 flex-col items-center justify-start gap-1 rounded-lg border-2 border-transparent py-1 tabular-nums",
              isSameDay(day, today) && "border-ring font-bold"
            );

            if (notes.length === 0) {
              return (
                <span key={day.toString()} className={cn(cell, "text-muted-foreground")}>
                  {format(day, "d")}
                </span>
              );
            }

            const Icon = humor?.icon;
            const description = [
              format(day, "d 'de' MMMM", { locale: ptBR }),
              notes.length === 1 ? "com anotação" : `${notes.length} anotações`,
              humor && `humor ${humor.label}`,
            ]
              .filter(Boolean)
              .join(", ");

            return (
              <Link
                key={day.toString()}
                href={`/patients/${patientId}/notes/${notes[0].id}`}
                aria-label={description}
                className={cn(cell, "bg-primary-soft font-bold hover:border-primary")}
              >
                {format(day, "d")}
                {Icon ? (
                  <Icon aria-hidden className={cn("size-6", humor.color)} />
                ) : (
                  <span aria-hidden className="size-2.5 rounded-full bg-primary" />
                )}
                {notes.length > 1 && (
                  <span aria-hidden className="text-sm">
                    {notes.length}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Toque em um dia marcado para abrir. O rosto mostra o humor.</p>
    </div>
  );
}
