"use client";

import { RECORD_ICONS } from "@/components/records/icons";
import { RecordButtons } from "@/components/records/RecordButtons";
import { RecordList } from "@/components/records/RecordList";
import { Button } from "@/components/ui/button";
import { chipClass } from "@/components/ui/chips";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { shortDay } from "@/lib/friendlyDate";
import { useToday } from "@/lib/hooks/useToday";
import { RECORD_TYPES, reportRecords, type RecordEntry } from "@/lib/records";
import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

/** Na ficha: os botões, o que foi registrado hoje e os dias anteriores. */
export function PatientRecords({
  patientId,
  types,
  records,
  podeAnotar,
  podeEscolher,
}: {
  patientId: string;
  types: string[];
  records: RecordEntry[];
  podeAnotar: boolean;
  podeEscolher: boolean;
}) {
  const router = useRouter();
  const today = useToday();
  const [choosing, setChoosing] = useState(false);
  const [days, setDays] = useState(0);
  // Anotador sem nenhum tipo ligado não tem o que fazer aqui; quem só vê lê que não há registro.
  if (podeAnotar && !podeEscolher && !types.length && !records.length) return null;

  const grouped = reportRecords(records, {});
  const todays = grouped.find(([day]) => day === today)?.[1] ?? [];
  const past = grouped.filter(([day]) => day !== today);

  return (
    <section aria-labelledby="titulo-registros" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-registros" className="text-lg font-bold">
          Registros do dia
        </h2>
        {podeEscolher && (
          <Button variant="outline" onClick={() => setChoosing(true)}>
            <SlidersHorizontal aria-hidden />
            Escolher
          </Button>
        )}
      </div>

      {podeAnotar && <RecordButtons patientId={patientId} types={types} onSaved={router.refresh} />}

      {todays.length > 0 ? (
        <RecordList records={todays} />
      ) : (
        <p className="text-muted-foreground">Nada registrado hoje.</p>
      )}

      {past.slice(0, days).map(([day, list]) => (
        <div key={day}>
          <h3 className="font-bold first-letter:uppercase">{shortDay(day)}</h3>
          <RecordList records={list} />
        </div>
      ))}
      {past.length > days && (
        <Button variant="ghost" block onClick={() => setDays(days + 7)}>
          {days ? "Ver dias mais antigos" : "Ver dias anteriores"}
        </Button>
      )}

      <Dialog open={choosing} onOpenChange={setChoosing}>
        {choosing && (
          <DialogContent title="Quais registros aparecem" keepOpen>
            <TypesForm patientId={patientId} types={types} onDone={() => setChoosing(false)} />
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}

function TypesForm({ patientId, types, onDone }: { patientId: string; types: string[]; onDone: () => void }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(types);
  const [busy, setBusy] = useState(false);

  const toggle = (key: string) =>
    setChosen((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

  const save = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/patients/${patientId}/quick-types`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ types: chosen }),
      });
      if (!response.ok) throw new Error();
      toast.success("Escolha salva.");
      router.refresh();
      onDone();
    } catch {
      toast.error("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">Vale para todos que cuidam desta pessoa. O que já foi registrado continua.</p>
      <div className="flex flex-wrap gap-2">
        {RECORD_TYPES.map(({ key, label }) => {
          const Icon = RECORD_ICONS[key];
          const on = chosen.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              data-state={on ? "on" : "off"}
              onClick={() => toggle(key)}
              className={chipClass}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </button>
          );
        })}
      </div>
      <Button size="lg" block disabled={busy} onClick={save}>
        {busy ? "Salvando..." : "Salvar"}
      </Button>
    </div>
  );
}
