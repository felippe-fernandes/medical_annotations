"use client";

import { chipClass, Chips } from "@/components/ui/chips";
import { DateField } from "@/components/ui/DateTimeFields";
import { inputClass } from "@/components/ui/field";
import { reportAppointments, type AppointmentState } from "@/lib/appointments";
import { useToday } from "@/lib/hooks/useToday";
import { lastConsultDay, notesInPeriod, presetRange, type Preset, type ReportNote } from "@/lib/period";
import { useState } from "react";

const day = (value: string) => value.split("-").reverse().join("/");

/** Período e marcações dos relatórios: os mesmos no PDF e no resumo com IA. */
export function useReportFilters(
  notes: ReportNote[],
  consultDays: string[] = [],
  /** Só o PDF passa: consulta no período deixa gerar mesmo sem anotação. */
  appointments: AppointmentState[] = []
) {
  const today = useToday() ?? "";
  const [preset, setPreset] = useState<Preset>("tudo");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [startInvalid, setStartInvalid] = useState(false);
  const [endInvalid, setEndInvalid] = useState(false);
  const [tags, setTags] = useState<string[]>([]);

  const consult = lastConsultDay(notes, today, consultDays);
  const custom = preset === "datas";
  const range = custom ? { start, end } : presetRange(preset, today, consult);
  const availableTags = [...new Set(notes.flatMap((note) => note.tags))].sort();
  const matching = notesInPeriod(notes, range, tags);
  const consults = reportAppointments(appointments, range, today).any;

  const toggleTag = (tag: string) =>
    setTags((current) => (current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]));

  const choose = (value: string) => {
    if (!value) return;
    setPreset(value as Preset);
    setStartInvalid(false);
    setEndInvalid(false);
  };

  const fields = (
    <div className="space-y-4">
      <div className="space-y-2">
        <h3 className="font-semibold">Período</h3>
        <Chips
          label="Período"
          value={preset}
          onChange={choose}
          options={[
            { value: "7", label: "7 dias" },
            { value: "30", label: "30 dias" },
            ...(consult ? [{ value: "consulta", label: "Desde a última consulta" }] : []),
            { value: "tudo", label: "Tudo" },
            { value: "datas", label: "Escolher datas" },
          ]}
        />
        {!consult && (
          <p className="text-sm text-muted-foreground">
            Para usar “desde a última consulta”, marque uma consulta como realizada ou o dia como “Consulta médica”.
          </p>
        )}
        {custom && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
            <label className="space-y-1 font-semibold">
              De
              <DateField aria-label="Data Início" value={start} onChange={setStart} onInvalidChange={setStartInvalid} className={inputClass} />
            </label>
            <label className="space-y-1 font-semibold">
              Até
              <DateField aria-label="Data Fim" value={end} onChange={setEnd} onInvalidChange={setEndInvalid} className={inputClass} />
            </label>
          </div>
        )}
        {preset === "consulta" && consult && (
          <p className="text-sm text-muted-foreground">{`De ${day(consult)} até hoje.`}</p>
        )}
      </div>

      {availableTags.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">Só dias marcados com (opcional)</h3>
          <div className="flex flex-wrap gap-2">
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={tags.includes(tag)}
                data-state={tags.includes(tag) ? "on" : "off"}
                onClick={() => toggleTag(tag)}
                className={chipClass}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      <p role="status" className="text-lg font-semibold">
        {matching.length === 0
          ? consults
            ? "Nenhuma anotação nesse filtro. O PDF sai com as consultas e diz que não houve anotações."
            : "Nenhuma anotação nesse filtro. Escolha um período maior."
          : matching.length === 1
            ? "1 anotação entra no relatório."
            : `${matching.length} anotações entram no relatório.`}
      </p>
    </div>
  );

  return { fields, range, tags, custom, invalid: startInvalid || endInvalid, empty: matching.length === 0 && !consults };
}
