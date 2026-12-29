"use client";

import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatLocalDate } from "@/lib/dateUtils";
import type { TodayPatient } from "@/lib/types/today";
import { fetchWithAuth } from "@/lib/utils/api";
import { Check, Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

/**
 * "Anotar": leva direto à anotação de hoje. Se ela já existe, abre para editar, para nunca
 * criar uma segunda do mesmo dia. Com mais de um paciente, pergunta de quem é.
 */
export function AnnotateButton({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState<TodayPatient[] | null>(null);

  const go = (patient: TodayPatient) => {
    setChoices(null);
    if (patient.todayNote) {
      toast.info("Hoje já tem anotação. Abrindo para editar.");
      router.push(`/patients/${patient.id}/notes/${patient.todayNote.id}/edit`);
    } else {
      router.push(`/patients/${patient.id}/notes/new`);
    }
  };

  const open = async () => {
    setBusy(true);
    try {
      const response = await fetchWithAuth(`/api/today?date=${formatLocalDate(new Date())}`);
      if (response.status === 401) return;
      if (!response.ok) throw new Error();
      const all = ((await response.json()) as { patients: TodayPatient[] }).patients;
      const patients = all.filter((patient) => patient.podeAnotar !== false);
      if (all.length > 0 && patients.length === 0) {
        toast.info("Você pode ver, mas quem anota é outra pessoa.");
      } else if (patients.length === 0) {
        toast.info("Cadastre o paciente antes de anotar.");
        router.push("/patients/new");
      } else if (patients.length === 1) {
        go(patients[0]);
      } else {
        setChoices(patients);
      }
    } catch {
      toast.error("Não deu para abrir a anotação. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={open} disabled={busy} aria-busy={busy} className={className}>
        {children}
      </button>
      <Dialog open={choices !== null} onOpenChange={(value) => !value && setChoices(null)}>
        <DialogContent title="Anotar de quem?">
          <ul className="space-y-2">
            {choices?.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  onClick={() => go(patient)}
                  className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-input px-4 py-3 text-left text-lg font-semibold hover:bg-muted"
                >
                  <span className="min-w-0 break-words">{patient.nome}</span>
                  {patient.todayNote ? (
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
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
