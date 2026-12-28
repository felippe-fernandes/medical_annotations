"use client";

import { parseDateToLocal } from "@/lib/dateUtils";
import type { DailyNote } from "@/lib/types";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

interface NotesCalendarViewProps {
  patientId: string;
  dailyNotes: DailyNote[];
}

function getDayInfo(notes: DailyNote[]) {
  if (notes.length === 0) return null;

  const humoresValidos = notes.filter(n => n.humor !== null).map(n => n.humor!);
  const humorMedio = humoresValidos.length > 0
    ? Math.round(humoresValidos.reduce((sum, h) => sum + h, 0) / humoresValidos.length)
    : null;

  const notaComSono = notes.find(n => n.horaAcordou || n.horaDormiu);
  const horaAcordou = notaComSono?.horaAcordou;
  const horaDormiu = notaComSono?.horaDormiu;

  return { humorMedio, horaAcordou, horaDormiu };
}

function getHumorEmoji(humor: number): string {
  const emojis = ["😢", "😟", "😐", "🙂", "😄"];
  return emojis[humor - 1] || "😐";
}

export function NotesCalendarView({ patientId, dailyNotes }: NotesCalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const today = new Date();

  const notesByDate = useMemo(() => {
    const map = new Map<string, DailyNote[]>();
    dailyNotes.forEach((note) => {
      const noteDate = parseDateToLocal(note.data);
      const dateKey = format(noteDate, "yyyy-MM-dd");
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
      }
      map.get(dateKey)!.push(note);
    });
    return map;
  }, [dailyNotes]);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentMonth]);

  const previousMonth = () => {
    setCurrentMonth(subMonths(currentMonth, 1));
  };

  const nextMonth = () => {
    setCurrentMonth(addMonths(currentMonth, 1));
  };

  const goToToday = () => {
    setCurrentMonth(new Date());
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border bg-card px-6 py-4">
        <h2 className="text-base font-semibold text-foreground">
          {format(currentMonth, "MMMM 'de' yyyy", { locale: ptBR })}
        </h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-md bg-card border border-input">
            <button
              type="button"
              onClick={previousMonth}
              className="flex h-9 w-12 items-center justify-center rounded-l-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <span className="sr-only">Mês anterior</span>
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goToToday}
              className="hidden px-3.5 text-sm font-semibold text-foreground hover:bg-accent transition-colors md:block"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="flex h-9 w-12 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <span className="sr-only">Próximo mês</span>
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Calendar Grid */}
      <div className="flex-1 bg-muted">
        {/* Week days header */}
        <div className="grid grid-cols-7 gap-px border-b border-border bg-card text-center text-xs font-semibold text-muted-foreground">
          <div className="bg-muted py-2">Dom</div>
          <div className="bg-muted py-2">Seg</div>
          <div className="bg-muted py-2">Ter</div>
          <div className="bg-muted py-2">Qua</div>
          <div className="bg-muted py-2">Qui</div>
          <div className="bg-muted py-2">Sex</div>
          <div className="bg-muted py-2">Sáb</div>
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7 gap-px bg-card text-xs text-foreground">
          {calendarDays.map((day) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayNotes = notesByDate.get(dateKey) || [];
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isToday = isSameDay(day, today);
            const dayInfo = getDayInfo(dayNotes);

            return (
              <div
                key={day.toString()}
                className={`min-h-[100px] bg-muted px-2 py-2 ${!isCurrentMonth ? "relative before:absolute before:inset-0 before:bg-card" : ""
                  }`}
              >
                <time
                  dateTime={format(day, "yyyy-MM-dd")}
                  className={`relative inline-flex items-center justify-center w-6 h-6 ${isToday
                      ? "rounded-full bg-primary text-primary-foreground font-semibold"
                      : isCurrentMonth
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                >
                  {format(day, "d")}
                </time>

                {dayNotes.length > 0 && dayInfo && (
                  <div className="mt-1 space-y-1">
                    {/* Humor médio */}
                    {dayInfo.humorMedio && (
                      <Link
                        href={`/patients/${patientId}/notes/${dayNotes[0].id}`}
                        className="block rounded px-1.5 py-0.5 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                      >
                        <span className="mr-1">{getHumorEmoji(dayInfo.humorMedio)}</span>
                        Humor: {dayInfo.humorMedio}/5
                      </Link>
                    )}

                    {/* Horários de sono */}
                    {(dayInfo.horaAcordou || dayInfo.horaDormiu) && (
                      <Link
                        href={`/patients/${patientId}/notes/${dayNotes[0].id}`}
                        className="block rounded px-1.5 py-0.5 text-xs font-medium bg-secondary text-foreground hover:bg-accent transition-colors"
                      >
                        {dayInfo.horaAcordou && (
                          <div className="flex items-center gap-1 truncate">
                            <Sun size={12} className="text-warning flex-shrink-0" />
                            <span>{dayInfo.horaAcordou}</span>
                          </div>
                        )}
                        {dayInfo.horaDormiu && (
                          <div className="flex items-center gap-1 truncate">
                            <Moon size={12} className="text-primary flex-shrink-0" />
                            <span>{dayInfo.horaDormiu}</span>
                          </div>
                        )}
                      </Link>
                    )}

                    {/* Indicador de múltiplas notas */}
                    {dayNotes.length > 1 && (
                      <div className="text-xs text-muted-foreground px-1.5">
                        {dayNotes.length} anotações
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
