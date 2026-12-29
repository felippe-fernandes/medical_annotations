"use client";

import { HumorFace } from "@/components/humor/HumorFace";
import { Card } from "@/components/ui/card";
import { Chips } from "@/components/ui/chips";
import { DateField } from "@/components/ui/DateTimeFields";
import { inputClass } from "@/components/ui/field";
import { ListSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { formatLocalDate, parseDateToLocal } from "@/lib/dateUtils";
import { friendlyDay } from "@/lib/friendlyDate";
import { lastDays } from "@/lib/period";
import { LatestNote, PatientsWithNotes } from "@/lib/types";
import { useUnauthorizedHandler } from "@/lib/utils/api";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface DashboardStats {
  totalPatients: number;
  totalNotes: number;
  totalHourlyNotes: number;
  filteredNotes: number;
  todayNotes: number;
  recentNotes: number;
  avgHumor: string | null;
  latestNotes: LatestNote[];
  patientsWithNotes: PatientsWithNotes[];
}

const PRESETS = [
  { value: "7", label: "7 dias" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
  { value: "datas", label: "Escolher datas" },
];

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const today = () => formatLocalDate(new Date());

/** Resumo de um período: o que antes eram os cartões de estatística. */
export function DashboardClient() {
  const [preset, setPreset] = useState("30");
  const [startDate, setStartDate] = useState(() => lastDays(today(), 30).start);
  const [endDate, setEndDate] = useState(today);
  // Os números guardam de qual período são, para os antigos nunca passarem por novos.
  const [result, setResult] = useState<{ period: string; stats: DashboardStats } | null>(null);
  const requested = useRef("");
  const [error, setError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);

  const { UnauthorizedScreen } = useUnauthorizedHandler();

  const choose = (value: string) => {
    if (!value) return;
    setPreset(value);
    if (value === "datas") return;
    const range = lastDays(today(), Number(value));
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const fetchStats = useCallback(
    async (retryCount = 0) => {
      if (retryCount === 0) setError(null);
      // Data ainda sendo digitada: espera ficar completa.
      if (!startDate || !endDate) return;
      const period = `${startDate}|${endDate}`;
      requested.current = period;

      try {
        const params = new URLSearchParams({ startDate, endDate, today: today() });
        const response = await fetch(`/api/dashboard/stats?${params}`);

        if (response.status === 401) {
          setIsUnauthorized(true);
          return;
        }
        if (!response.ok) throw new Error(`Erro ${response.status}`);

        const stats = await response.json();
        // Resposta atrasada de um período que a pessoa já trocou.
        if (requested.current === period) setResult({ period, stats });
      } catch {
        if (requested.current !== period) return;
        if (retryCount < 2) setTimeout(() => fetchStats(retryCount + 1), 1000 * (retryCount + 1));
        else setError("Confira a internet e toque em “Tentar de novo”.");
      }
    },
    [startDate, endDate]
  );

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (isUnauthorized) return <UnauthorizedScreen />;

  const now = today();
  const stats = result?.stats;
  const loading = Boolean(result && startDate && endDate && result.period !== `${startDate}|${endDate}`);
  const average = stats?.avgHumor ? Math.round(Number(stats.avgHumor)) : null;

  return (
    <section aria-labelledby="periodo" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="periodo" className="text-xl font-bold">
          Resumo do período
        </h2>
        <span role="status" className="text-sm font-semibold text-muted-foreground">
          {loading ? "Atualizando…" : ""}
        </span>
      </div>
      <Chips label="Período" options={PRESETS} value={preset} onChange={choose} />
      {preset === "datas" && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3">
          <label className="space-y-1 font-semibold">
            De
            <DateField value={startDate} onChange={setStartDate} className={inputClass} />
          </label>
          <label className="space-y-1 font-semibold">
            Até
            <DateField value={endDate} onChange={setEndDate} className={inputClass} />
          </label>
        </div>
      )}

      {error ? (
        <ErrorState title="Não deu para carregar o resumo" onRetry={() => fetchStats()}>
          {error}
        </ErrorState>
      ) : !stats ? (
        <ListSkeleton rows={2} label="Carregando o resumo" />
      ) : (
        <Card aria-busy={loading} className={cn("space-y-4 transition-opacity", loading && "opacity-40")}>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-sm text-muted-foreground">Anotações no período</dt>
              <dd className="text-3xl font-bold tabular-nums">{stats.filteredNotes}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Humor médio (de 1 a 5)</dt>
              <dd className="text-3xl font-bold tabular-nums">{stats.avgHumor?.replace(".", ",") ?? "–"}</dd>
              {average && (
                <dd>
                  <HumorFace value={average} />
                </dd>
              )}
            </div>
          </dl>

          {stats.latestNotes.length === 0 ? (
            <p className="border-t border-border pt-3 text-muted-foreground">Nenhuma anotação nesse período.</p>
          ) : (
            <div className="border-t border-border pt-3">
              <h3 className="font-bold">Últimas anotações</h3>
              <ul className="divide-y divide-border">
                {stats.latestNotes.map((note) => (
                  <li key={note.id}>
                    <Link href={`/patients/${note.patient.id}/notes/${note.id}`} className="block space-y-1 py-3">
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-primary">
                          <span className="first-letter:uppercase">
                            {friendlyDay(formatLocalDate(parseDateToLocal(note.data)), now)}
                          </span>
                          {stats.totalPatients > 1 && ` · ${note.patient.nome}`}
                        </span>
                        <HumorFace value={note.humor} className="text-sm" />
                      </span>
                      {note.tags?.length > 0 && (
                        <span className="block text-sm text-muted-foreground">{note.tags.join(", ")}</span>
                      )}
                      {note.detalhesExtras && <span className="line-clamp-2 block">{note.detalhesExtras}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {stats.patientsWithNotes.length > 1 && (
            <div className="border-t border-border pt-3">
              <h3 className="font-bold">Por paciente</h3>
              <ul>
                {stats.patientsWithNotes.map((patient) => (
                  <li key={patient.id}>
                    <Link href={`/patients/${patient.id}`} className="flex min-h-11 items-center justify-between gap-2">
                      <span className="font-semibold text-primary">{patient.nome}</span>
                      <span>{count(patient._count.dailyNotes, "anotação", "anotações")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="border-t border-border pt-3 text-sm text-muted-foreground">
            {`No total: ${count(stats.totalPatients, "paciente", "pacientes")}, ${count(stats.totalNotes, "anotação", "anotações")} e ${count(stats.totalHourlyNotes, "registro por hora", "registros por hora")}.`}
          </p>
        </Card>
      )}
    </section>
  );
}
