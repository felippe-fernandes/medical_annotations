"use client";

import { HumorFace } from "@/components/humor/HumorFace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { Field, Input, inputClass } from "@/components/ui/field";
import { parseDateToLocal } from "@/lib/dateUtils";
import type { DailyNote } from "@/lib/types";
import { format, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, ChevronDown, ChevronRight, List, Moon, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NotesCalendarView } from "./NotesCalendarView";

interface NotesFilterViewProps {
  patientId: string;
  dailyNotes: DailyNote[];
}

export function NotesFilterView({ patientId, dailyNotes }: NotesFilterViewProps) {
  const today = startOfDay(new Date());
  const currentMonthKey = format(today, "yyyy-MM");

  const [searchText, setSearchText] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  // O mês corrente e o da anotação mais recente, para a lista não abrir toda fechada.
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(
    () => new Set([currentMonthKey, ...dailyNotes.slice(0, 1).map((note) => format(parseDateToLocal(note.data), "yyyy-MM"))])
  );
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  // Extrair todas as tags únicas
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    dailyNotes.forEach((note) => {
      note.tags.forEach((tag) => tags.add(tag));
    });
    return Array.from(tags).sort();
  }, [dailyNotes]);

  // Filtrar notas
  const filteredNotes = useMemo(() => {
    return dailyNotes.filter((note) => {
      // Filtro de tag
      if (selectedTag && !note.tags.includes(selectedTag)) {
        return false;
      }

      // Filtro de busca de texto
      if (searchText) {
        const searchLower = searchText.toLowerCase();
        const matchesDetails = note.detalhesExtras?.toLowerCase().includes(searchLower);
        const matchesHourly = note.hourlyNotes.some((hn) =>
          hn.descricao.toLowerCase().includes(searchLower)
        );
        const matchesTags = note.tags.some((tag) =>
          tag.toLowerCase().includes(searchLower)
        );

        if (!matchesDetails && !matchesHourly && !matchesTags) {
          return false;
        }
      }

      return true;
    });
  }, [dailyNotes, selectedTag, searchText]);

  const notesByMonth = useMemo(() => {
    const grouped = new Map<string, DailyNote[]>();

    filteredNotes.forEach((note) => {
      const noteDate = parseDateToLocal(note.data);
      const monthKey = format(noteDate, "yyyy-MM");

      if (!grouped.has(monthKey)) {
        grouped.set(monthKey, []);
      }
      grouped.get(monthKey)!.push(note);
    });

    return Array.from(grouped.entries())
      .map(([key, notes]) => {
        const firstNote = notes[0];
        const noteDate = parseDateToLocal(firstNote.data);
        const month = format(noteDate, "MMMM", { locale: ptBR }).toLowerCase();
        const year = format(noteDate, "yyyy", { locale: ptBR });
        const monthLabel = `${month} de ${year}`;

        return {
          monthKey: key,
          monthLabel,
          notes,
        };
      })
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [filteredNotes]);

  const toggleMonth = (monthKey: string) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthKey)) {
        next.delete(monthKey);
      } else {
        next.add(monthKey);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedMonths(new Set(notesByMonth.map((m) => m.monthKey)));
  };

  const collapseAll = () => {
    setExpandedMonths(new Set());
  };

  const hasActiveFilters = searchText || selectedTag;

  return (
    <section aria-labelledby="anotacoes" className="space-y-3">
      <h2 id="anotacoes" className="text-lg font-bold">
        Anotações
      </h2>
      <Chips
        label="Visualização"
        value={viewMode}
        onChange={(value) => value && setViewMode(value as "list" | "calendar")}
        options={[
          { value: "list", label: <><List aria-hidden className="size-5" />Lista</> },
          { value: "calendar", label: <><Calendar aria-hidden className="size-5" />Calendário</> },
        ]}
      />

      {viewMode === "calendar" ? (
        <NotesCalendarView patientId={patientId} dailyNotes={dailyNotes} />
      ) : (
        <>
          <div className="space-y-3">
            <Field label="Buscar" htmlFor="busca">
              <Input
                id="busca"
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar em anotações..."
              />
            </Field>
            {allTags.length > 0 && (
              <Field label="Marcação" htmlFor="marcacao">
                <select id="marcacao" value={selectedTag} onChange={(e) => setSelectedTag(e.target.value)} className={inputClass}>
                  <option value="">Todas</option>
                  {allTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-muted-foreground">
                {filteredNotes.length} {filteredNotes.length === 1 ? "anotação encontrada" : "anotações encontradas"}
              </p>
              {hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchText("");
                    setSelectedTag("");
                  }}
                >
                  Limpar filtros
                </Button>
              )}
            </div>
          </div>

          {notesByMonth.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" className="flex-1" onClick={expandAll}>
                Abrir todos os meses
              </Button>
              <Button variant="ghost" size="sm" className="flex-1" onClick={collapseAll}>
                Fechar todos
              </Button>
            </div>
          )}

          {filteredNotes.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-6 text-center">
              Nenhuma anotação com esse filtro. Tente outra palavra ou toque em “Limpar filtros”.
            </p>
          )}

          {notesByMonth.map(({ monthKey, monthLabel, notes }) => {
            const isExpanded = expandedMonths.has(monthKey);
            const Chevron = isExpanded ? ChevronDown : ChevronRight;

            return (
              <div key={monthKey} className="overflow-hidden rounded-xl border border-border bg-card">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleMonth(monthKey)}
                    className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 p-3 text-left hover:bg-muted"
                  >
                    <span className="flex items-center gap-2 text-lg font-bold">
                      <Chevron aria-hidden className="size-5 text-muted-foreground" />
                      <span className="first-letter:uppercase">{monthLabel}</span>
                    </span>
                    <span className="text-muted-foreground">
                      {notes.length} {notes.length === 1 ? "anotação" : "anotações"}
                    </span>
                  </button>
                </h3>

                {isExpanded && (
                  <ul className="divide-y divide-border border-t border-border">
                    {notes.map((note) => {
                      const noteDate = parseDateToLocal(note.data);
                      const isToday = startOfDay(noteDate).getTime() === today.getTime();

                      return (
                        <li key={note.id}>
                          <Link href={`/patients/${patientId}/notes/${note.id}`} className="block space-y-2 p-3 hover:bg-muted">
                            <span className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold">
                                {format(noteDate, "d 'de' MMMM", { locale: ptBR })}
                                <span className="font-normal text-muted-foreground">
                                  {" "}
                                  · {format(noteDate, "EEEE", { locale: ptBR })}
                                </span>
                              </span>
                              {isToday && <Badge tone="primary">Hoje</Badge>}
                            </span>

                            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                              <HumorFace value={note.humor} />
                              {note.horaAcordou && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Sun aria-hidden className="size-4 text-muted-foreground" />
                                  Acordou {note.horaAcordou}
                                </span>
                              )}
                              {note.horaDormiu && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Moon aria-hidden className="size-4 text-muted-foreground" />
                                  Dormiu {note.horaDormiu}
                                </span>
                              )}
                            </span>

                            {note.detalhesExtras && (
                              <span className="line-clamp-2 block break-words text-muted-foreground">{note.detalhesExtras}</span>
                            )}

                            {note.tags.length > 0 && (
                              <span className="flex flex-wrap gap-1.5">
                                {note.tags.map((tag) => (
                                  <Badge key={tag} tone={tag === selectedTag ? "primary" : "neutral"}>
                                    {tag}
                                  </Badge>
                                ))}
                              </span>
                            )}

                            {note.autor && (
                              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <UserRound aria-hidden className="size-4" />
                                Anotado por {note.autor}
                              </span>
                            )}

                            {note.hourlyNotes.length > 0 && (
                              <span className="block text-sm text-muted-foreground">
                                {note.hourlyNotes.length}{" "}
                                {note.hourlyNotes.length === 1 ? "registro horário" : "registros horários"}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
