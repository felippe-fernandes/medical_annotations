"use client";

import { AppointmentForm } from "@/components/appointments/AppointmentForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { appointmentTitle, changes, pickState, splitAppointments, type AppointmentState } from "@/lib/appointments";
import { appointmentDay } from "@/lib/friendlyDate";
import { useToday } from "@/lib/hooks/useToday";
import { cn } from "@/lib/utils/cn";
import { format } from "date-fns";
import { CalendarCheck, CalendarPlus, CalendarX, History, MapPin, Pencil, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export interface AppointmentItem extends AppointmentState {
  id: string;
  createdAt: string;
  createdBy: string | null;
  /** Do mais antigo ao mais novo; cada um guarda como a consulta estava antes. */
  events: (AppointmentState & { action: string; by: string | null; at: string })[];
}

const OFFLINE = "Não foi possível salvar. Confira a internet e tente de novo.";
const DONE: Record<string, string> = {
  agendada: "Consulta reaberta.",
  realizada: "Marcada como realizada.",
  cancelada: "Consulta cancelada.",
};

export function Appointments({
  patientId,
  appointments,
  podeAnotar,
}: {
  patientId: string;
  appointments: AppointmentItem[];
  podeAnotar: boolean;
}) {
  const router = useRouter();
  const today = useToday();
  const [editing, setEditing] = useState<AppointmentItem | "nova" | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentItem | null>(null);
  const [history, setHistory] = useState<AppointmentItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const send = async (url: string, method: string, body: object) => {
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => null);
      // 409: outra pessoa mudou antes; recarregar mostra como ficou.
      if (response.status === 409) router.refresh();
      return { ok: response.ok, message: response.ok ? "" : (data?.error ?? OFFLINE) };
    } catch {
      return { ok: false, message: OFFLINE };
    } finally {
      setBusy(false);
    }
  };

  const save = async (fields: object) => {
    setError(undefined);
    const { ok, message } =
      editing === "nova"
        ? await send("/api/appointments", "POST", { patientId, ...fields })
        : await send(`/api/appointments/${editing!.id}`, "PUT", fields);
    if (!ok) return setError(message);
    toast.success("Consulta salva.");
    setEditing(null);
    router.refresh();
  };

  const setStatus = async (item: AppointmentItem, status: string) => {
    const { ok, message } = await send(`/api/appointments/${item.id}`, "PUT", { status });
    setCancelling(null);
    if (!ok) return void toast.error(message);
    toast.success(DONE[status]);
    router.refresh();
  };

  const open = (item: AppointmentItem | "nova") => {
    setError(undefined);
    setEditing(item);
  };

  const { upcoming, others } = splitAppointments(appointments, today ?? "");
  const [next, ...later] = upcoming;

  const card = (item: AppointmentItem, highlight = false) => {
    const unconfirmed = item.status === "agendada" && item.date < today!;
    return (
      <li
        key={item.id}
        data-testid="consulta"
        className={cn("space-y-2 rounded-xl border bg-card p-4", highlight ? "border-primary bg-primary-soft" : "border-border")}
      >
        {highlight && <p className="text-sm font-semibold text-primary">Próxima consulta</p>}
        <p className="text-lg font-bold first-letter:uppercase">
          {appointmentDay(item.date, today!)} às {item.time}
        </p>
        <p className="break-words font-semibold">{appointmentTitle(item)}</p>
        {item.place && (
          <p className="flex gap-2">
            <MapPin aria-hidden className="mt-0.5 size-5 shrink-0" />
            <span className="min-w-0 break-words">{item.place}</span>
          </p>
        )}
        {item.notes && <p className="whitespace-pre-wrap break-words">{item.notes}</p>}
        {item.status === "realizada" && (
          <Badge tone="success">
            <CalendarCheck aria-hidden />
            Realizada
          </Badge>
        )}
        {item.status === "cancelada" && (
          <Badge tone="destructive">
            <CalendarX aria-hidden />
            Cancelada
          </Badge>
        )}
        {unconfirmed && <Badge tone="warning">Falta dizer se aconteceu</Badge>}

        <div className="flex flex-wrap gap-2">
          {podeAnotar && (
            <>
              {item.status === "agendada" && item.date <= today! && (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => setStatus(item, "realizada")}>
                  <CalendarCheck aria-hidden />
                  Marcar como realizada
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => open(item)}>
                <Pencil aria-hidden />
                Editar
              </Button>
              {item.status === "agendada" ? (
                <Button variant="destructive-outline" size="sm" onClick={() => setCancelling(item)}>
                  <CalendarX aria-hidden />
                  Cancelar consulta
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => setStatus(item, "agendada")}>
                  <RotateCcw aria-hidden />
                  Reabrir
                </Button>
              )}
            </>
          )}
          {item.events.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setHistory(item)}>
              <History aria-hidden />
              Histórico
            </Button>
          )}
        </div>
      </li>
    );
  };

  return (
    <section id="consultas" aria-labelledby="titulo-consultas" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-consultas" className="text-lg font-bold">
          Consultas
        </h2>
        {podeAnotar && (
          <Button variant="outline" onClick={() => open("nova")}>
            <CalendarPlus aria-hidden />
            Marcar consulta
          </Button>
        )}
      </div>

      {/* "Hoje" é o do aparelho: até saber, não dá para separar o que já passou. */}
      {!today ? null : (
        <>
          {next ? (
            <ul className="space-y-3">
              {card(next, true)}
              {later.map((item) => card(item))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-input p-5 text-center text-muted-foreground">
              Nenhuma consulta marcada.
            </p>
          )}
          {others.length > 0 && (
            <details>
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
                Anteriores e canceladas ({others.length})
              </summary>
              <ul className="space-y-3 pt-2">{others.map((item) => card(item))}</ul>
            </details>
          )}
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent title={editing === "nova" ? "Marcar consulta" : "Editar consulta"} keepOpen>
          {editing && <AppointmentForm initial={editing === "nova" ? undefined : pickState(editing)} busy={busy} error={error} onSubmit={save} />}
        </DialogContent>
      </Dialog>

      <Dialog open={history !== null} onOpenChange={(value) => !value && setHistory(null)}>
        <DialogContent title="Histórico da consulta">
          {history && <HistoryList item={history} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(value) => !value && setCancelling(null)}
        title="Cancelar esta consulta?"
        confirmLabel="Sim, cancelar a consulta"
        onConfirm={() => setStatus(cancelling!, "cancelada")}
        busy={busy}
      >
        Ela continua guardada em “Anteriores e canceladas”, e dá para reabrir.
      </ConfirmDialog>
    </section>
  );
}

const ACTIONS: Record<string, string> = { editada: "Editada", realizada: "Marcada como realizada", cancelada: "Cancelada", reaberta: "Reaberta" };
const when = (at: string) => format(new Date(at), "dd/MM/yyyy 'às' HH:mm");

function HistoryList({ item }: { item: AppointmentItem }) {
  return (
    <ol className="divide-y divide-border">
      <li className="py-2">
        <p className="font-semibold">Marcada{item.createdBy && ` por ${item.createdBy}`}</p>
        <p className="text-sm text-muted-foreground">{when(item.createdAt)}</p>
      </li>
      {item.events.map((event, index) => (
        <li key={index} className="space-y-1 py-2">
          <p className="font-semibold">
            {ACTIONS[event.action] ?? event.action}
            {event.by && ` por ${event.by}`}
          </p>
          <p className="text-sm text-muted-foreground">{when(event.at)}</p>
          {event.action === "editada" &&
            changes(event, item.events[index + 1] ?? item).map((line) => (
              <p key={line} className="break-words">
                {line}
              </p>
            ))}
        </li>
      ))}
    </ol>
  );
}
