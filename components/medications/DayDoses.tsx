"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatLocalDate } from "@/lib/dateUtils";
import { YESTERDAY_UNTIL, type Dose } from "@/lib/doses";
import { cn } from "@/lib/utils/cn";
import { format } from "date-fns";
import { AlarmClock, Check, Clock, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const clock = (at: string | Date) => format(new Date(at), "HH:mm");
const OFFLINE = "Não foi possível salvar. Confira a internet e tente de novo.";

/** O dia e a hora do aparelho, para a tela parada acompanhar o relógio. */
function useClock() {
  const read = () => ({ day: formatLocalDate(new Date()), time: clock(new Date()) });
  const [now, setNow] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** "08:00" ou "Ontem, 23:00". */
const when = (dose: Dose) => (dose.yesterday ? `Ontem, ${dose.time}` : dose.time);

/** As doses de hoje e as pendentes de ontem: o que falta e quem já deu. */
export function DayDoses({
  doses,
  podeAnotar,
  onChanged,
}: {
  doses: Dose[];
  podeAnotar: boolean;
  onChanged: () => unknown;
}) {
  const now = useClock();
  const [busy, setBusy] = useState(false);
  const [undoing, setUndoing] = useState<Dose | null>(null);

  // Virou o dia com a tela aberta: o que era "hoje" passou a ser ontem.
  const stale = doses.some((dose) => !dose.yesterday && dose.day !== now.day);
  useEffect(() => {
    if (stale) onChanged();
    // `stale` é sim ou não: com o relógio do aparelho errado, recarrega uma vez e para.
  }, [stale, onChanged]);

  const send = async (url: string, init: RequestInit) => {
    setBusy(true);
    try {
      const response = await fetch(url, init);
      const data = await response.json().catch(() => null);
      if (response.ok) return true;
      if (data?.given) {
        const { by, at } = data.given;
        toast.warning(`${by ?? "Você"} já marcou esta dose às ${clock(at)}. Nada foi registrado de novo.`);
      } else {
        toast.error(data?.error ?? OFFLINE);
      }
      return false;
    } catch {
      toast.error(OFFLINE);
      return false;
    } finally {
      // Deu certo ou não, mostra como está agora: outra pessoa pode ter mexido.
      await onChanged();
      setBusy(false);
    }
  };

  const mark = async ({ medicationId, day, time }: Dose) => {
    const ok = await send("/api/doses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ medicationId, day, time, offset: new Date().getTimezoneOffset() }),
    });
    if (ok) toast.success("Dose marcada como dada.");
  };

  const undo = async (dose: Dose) => {
    const ok = await send(`/api/doses/${dose.given!.id}`, { method: "DELETE" });
    setUndoing(null);
    if (ok) toast.success("Marcação desfeita.");
  };

  return (
    <>
      <ul className="divide-y divide-border">
        {doses.filter((dose) => !dose.yesterday || now.time < YESTERDAY_UNTIL).map((dose) => {
          const late = !dose.given && (dose.yesterday || dose.time <= now.time);
          const name = `${dose.nome} ${dose.dosagem}`;
          return (
            <li key={`${dose.medicationId}-${dose.day}-${dose.time}`} data-testid="dose" className="space-y-2 py-3 first:pt-1 last:pb-0">
              <div className="flex gap-3">
                <span className={cn("text-xl font-bold tabular-nums", late && "text-warning")}>{when(dose)}</span>
                <span className="min-w-0 flex-1 break-words">
                  <strong>{dose.nome}</strong> {dose.dosagem}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {dose.given ? (
                  <Badge tone="success">
                    <Check aria-hidden />
                    {dose.given.by ?? "Você"} deu · marcado às {clock(dose.given.at)}
                  </Badge>
                ) : late ? (
                  <Badge tone="warning">
                    <AlarmClock aria-hidden />
                    Pendente, passou do horário
                  </Badge>
                ) : (
                  <Badge>
                    <Clock aria-hidden />
                    Pendente
                  </Badge>
                )}
                {podeAnotar &&
                  (dose.given ? (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setUndoing(dose)}>
                      <Undo2 aria-hidden />
                      Desfazer
                      <span className="sr-only">
                        {" "}
                        {name}, {when(dose)}
                      </span>
                    </Button>
                  ) : (
                    <Button variant="outline" disabled={busy} onClick={() => mark(dose)}>
                      <Check aria-hidden />
                      Marcar como dado
                      <span className="sr-only">
                        : {name}, {when(dose)}
                      </span>
                    </Button>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={undoing !== null}
        onOpenChange={(open) => !open && setUndoing(null)}
        title="Desfazer esta marcação?"
        confirmLabel="Sim, desfazer"
        onConfirm={() => undo(undoing!)}
        busy={busy}
      >
        {undoing?.nome} ({undoing && when(undoing)}) volta a aparecer como pendente. Desfaça só se a dose não foi dada.
      </ConfirmDialog>
    </>
  );
}
