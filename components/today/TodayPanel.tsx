"use client";

import { HumorFace } from "@/components/humor/HumorFace";
import { DayDoses } from "@/components/medications/DayDoses";
import { LowStockAlert } from "@/components/medications/LowStock";
import { SharedBadge } from "@/components/patients/SharedBadge";
import { RecordButtons } from "@/components/records/RecordButtons";
import { RecordList } from "@/components/records/RecordList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { formatLocalDate } from "@/lib/dateUtils";
import { appointmentDay, longDay, shortDay } from "@/lib/friendlyDate";
import { appointmentTitle } from "@/lib/appointments";
import type { DayNote, TodayPatient } from "@/lib/types/today";
import { fetchWithAuth } from "@/lib/utils/api";
import { CalendarClock, Check, Clock, Moon, Pencil, Pill, Plus, Sun, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export function TodayPanel() {
  const [today, setToday] = useState<string | null>(null);
  const [patients, setPatients] = useState<TodayPatient[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    // O dia é o do aparelho, então só existe no navegador.
    const date = formatLocalDate(new Date());
    setToday(date);
    setFailed(false);
    try {
      const response = await fetchWithAuth(`/api/today?date=${date}&offset=${new Date().getTimezoneOffset()}`);
      if (response.status === 401) return;
      if (!response.ok) throw new Error();
      setPatients((await response.json()).patients ?? []);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
    // O app fica aberto no celular: ao voltar para ele, outra pessoa pode já ter marcado uma dose.
    const refresh = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [load]);

  const pending = patients?.filter((p) => !p.todayNote) ?? [];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-bold">Hoje</h1>
        <p className="text-lg text-muted-foreground first-letter:uppercase">{today ? longDay(today) : "\u00a0"}</p>
      </header>

      {failed ? (
        <ErrorState title="Não deu para carregar o dia" onRetry={load}>
          Confira a internet e toque em “Tentar de novo”. O que já foi salvo continua salvo.
        </ErrorState>
      ) : !patients ? (
        <ListSkeleton rows={2} label="Carregando o dia" />
      ) : patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Comece por quem você cuida"
          action={
            <Button asChild size="lg">
              <Link href="/patients/new">
                <Plus aria-hidden />
                Cadastrar paciente
              </Link>
            </Button>
          }
        >
          Depois é só anotar o dia em poucos toques.
        </EmptyState>
      ) : (
        <>
          {patients.length > 1 && (
            <p role="status" className="text-lg font-semibold">
              {pending.length === 0
                ? "Todos já têm anotação de hoje."
                : `Falta anotar: ${pending.map((p) => p.nome).join(", ")}.`}
            </p>
          )}
          {/* Quem falta anotar vem primeiro. */}
          {[...pending, ...patients.filter((p) => p.todayNote)].map((patient) => (
            <PatientDay key={patient.id} patient={patient} today={today} onChanged={load} />
          ))}
        </>
      )}
    </div>
  );
}

function PatientDay({
  patient,
  today,
  onChanged,
}: {
  patient: TodayPatient;
  today: string | null;
  onChanged: () => Promise<void>;
}) {
  const note = patient.todayNote;
  const hasWeek = patient.week.some((day) => day.note);

  return (
    <section aria-labelledby={`p-${patient.id}`} className="space-y-3">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`p-${patient.id}`} className="min-w-0 break-words text-xl font-bold">
            <Link href={`/patients/${patient.id}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
              {patient.nome}
            </Link>
          </h2>
          {note ? (
            <Badge tone="success">
              <Check aria-hidden />
              Anotado hoje
            </Badge>
          ) : (
            <Badge tone="warning">
              <Clock aria-hidden />
              Falta anotar
            </Badge>
          )}
        </div>

        <SharedBadge shared={patient.compartilhado} />

        {patient.nextAppointment && today && (
          <Link
            href={`/patients/${patient.id}#consultas`}
            className="flex min-h-11 gap-3 rounded-lg border border-primary bg-primary-soft p-3"
          >
            <CalendarClock aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            <span className="min-w-0 break-words">
              <strong>
                Consulta {appointmentDay(patient.nextAppointment.date, today)} às {patient.nextAppointment.time}
              </strong>
              <span className="block">{appointmentTitle(patient.nextAppointment)}</span>
            </span>
          </Link>
        )}

        <LowStockAlert items={patient.lowStock} podeEditar={patient.podeAnotar} onChanged={onChanged} />

        {today && patient.doses.length > 0 && (
          <div>
            <h3 className="font-bold">Remédios de hoje</h3>
            <DayDoses doses={patient.doses} podeAnotar={patient.podeAnotar} onChanged={onChanged} />
          </div>
        )}
        {/* Sem remédio nenhum, a lista de medicamentos abaixo já diz. */}
        {!patient.podeAnotar && patient.doses.length === 0 && patient.medications.length > 0 && (
          <div>
            <h3 className="font-bold">Remédios de hoje</h3>
            <p className="text-muted-foreground">Nenhum remédio com horário marcado.</p>
          </div>
        )}

        <Records patient={patient} onChanged={onChanged} />

        {note && <DayState note={note} />}

        {!patient.podeAnotar ? (
          note && (
            <Button asChild variant="outline" size="lg" block>
              <Link href={`/patients/${patient.id}/notes/${note.id}`}>Ver anotação de hoje</Link>
            </Button>
          )
        ) : note ? (
          <Button asChild variant="outline" size="lg" block>
            <Link href={`/patients/${patient.id}/notes/${note.id}/edit`}>
              <Pencil aria-hidden />
              Editar anotação de hoje
            </Link>
          </Button>
        ) : (
          <Button asChild size="lg" block>
            <Link href={`/patients/${patient.id}/notes/new`}>
              <Plus aria-hidden />
              Anotar o dia de hoje
            </Link>
          </Button>
        )}

        <Medicines patient={patient} />
      </Card>

      {hasWeek && <Week patient={patient} />}
    </section>
  );
}

/** Registrar em dois toques e conferir o que já foi anotado hoje. */
function Records({ patient, onChanged }: { patient: TodayPatient; onChanged: () => Promise<void> }) {
  const canRecord = patient.podeAnotar && patient.quickTypes.length > 0;
  const hidden = patient.records.length - 3;
  if (patient.podeAnotar && !canRecord && patient.records.length === 0) return null;

  return (
    <div className="space-y-2">
      <h3 className="font-bold">Registros de hoje</h3>
      {canRecord && <RecordButtons patientId={patient.id} types={patient.quickTypes} onSaved={onChanged} />}
      {!patient.podeAnotar && patient.records.length === 0 && <p className="text-muted-foreground">Nada registrado hoje.</p>}
      {patient.records.length > 0 && <RecordList records={patient.records.slice(0, 3)} onChanged={onChanged} />}
      {hidden > 0 && (
        <Link href={`/patients/${patient.id}`} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
          Ver todos na ficha ({patient.records.length})
        </Link>
      )}
    </div>
  );
}

/** Os remédios em uso que não têm lembrete: os outros já aparecem nas doses de hoje. */
function Medicines({ patient }: { patient: TodayPatient }) {
  const others = patient.medications.filter((med) => med.reminderTimes.length === 0);
  if (patient.medications.length > 0 && others.length === 0) return null;

  return (
    <div className="space-y-1 border-t border-border pt-3">
      <h3 className="flex items-center gap-2 font-bold">
        <Pill aria-hidden className="size-5 text-muted-foreground" />
        Medicamentos em uso ({others.length})
      </h3>
      {others.length === 0 ? (
        <p className="text-muted-foreground">
          Nenhum cadastrado.{" "}
          {patient.podeAnotar && (
            <Link href="/medications" className="font-semibold text-primary underline underline-offset-4">
              Adicionar
            </Link>
          )}
        </p>
      ) : (
        <ul className="space-y-1">
          {others.map((med) => (
            <li key={med.id} className="break-words">
              <strong>{med.nome}</strong> {med.dosagem}
              <span className="text-muted-foreground"> · {med.frequencia}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Os três números do dia, grandes o bastante para ler de relance. */
function DayState({ note }: { note: DayNote }) {
  const stat = "space-y-0.5";
  const label = "flex items-center gap-1.5 text-sm text-muted-foreground [&_svg]:size-4";
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-3">
      <div className={stat}>
        <dt className={label}>Humor</dt>
        <dd className="text-lg font-bold">
          {note.humor ? <HumorFace value={note.humor} iconClassName="size-8" /> : "Sem registro"}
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
  );
}

/** Sono e humor dos sete últimos dias, em tabela: lê igual com fonte grande. */
function Week({ patient }: { patient: TodayPatient }) {
  return (
    <Card className="@container overflow-x-auto p-3">
      <table className="w-full text-left tabular-nums">
        <caption className="mb-2 text-left font-bold">Últimos 7 dias</caption>
        <thead className="text-sm text-muted-foreground">
          <tr>
            <th scope="col" className="py-1 pr-1.5 font-normal">Dia</th>
            <th scope="col" className="py-1 pr-1.5 font-normal">Humor</th>
            <th scope="col" className="py-1 pr-1.5 font-normal">Acordou</th>
            <th scope="col" className="py-1 font-normal">Dormiu</th>
          </tr>
        </thead>
        <tbody>
          {patient.week.map(({ date, note }) => (
            <tr key={date} className="border-t border-border">
              <th scope="row" className="h-11 whitespace-nowrap pr-1.5 font-semibold">
                {note ? (
                  <Link
                    href={`/patients/${patient.id}/notes/${note.id}`}
                    className="inline-flex min-h-11 min-w-11 items-center text-primary underline underline-offset-4"
                  >
                    {shortDay(date)}
                  </Link>
                ) : (
                  shortDay(date)
                )}
              </th>
              {note ? (
                <>
                  <td className="py-2 pr-1.5">
                    {note.humor ? <HumorFace value={note.humor} className="flex-col items-start gap-0 text-sm @[18rem]:flex-row @[18rem]:items-center @[18rem]:gap-1.5" /> : "–"}
                  </td>
                  <td className="py-2 pr-1.5">{note.horaAcordou ?? "–"}</td>
                  <td className="py-2">{note.horaDormiu ?? "–"}</td>
                </>
              ) : (
                <td colSpan={3} className="py-2 text-muted-foreground">
                  sem anotação
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
