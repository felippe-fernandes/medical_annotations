"use client";

import { DayDoses } from "@/components/medications/DayDoses";
import { ErrorState } from "@/components/ui/states";
import type { Dose } from "@/lib/doses";
import { useQuery } from "@tanstack/react-query";
import { Pill } from "lucide-react";

/**
 * As doses na ficha. Sem remédio com lembrete, some para quem anota; quem só vê lê que não há,
 * para não parecer que a tela está escondendo algo.
 */
export function PatientDoses({ patientId, podeAnotar }: { patientId: string; podeAnotar: boolean }) {
  const { data, error, refetch } = useQuery<Dose[]>({
    queryKey: ["doses", patientId],
    // Outra pessoa pode ter marcado: confere de novo sempre que a tela volta.
    staleTime: 0,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const offset = new Date().getTimezoneOffset();
      const response = await fetch(`/api/doses?patientId=${patientId}&offset=${offset}`);
      if (!response.ok) throw new Error(`Erro ${response.status}`);
      return response.json();
    },
  });

  if (error) {
    return (
      <ErrorState title="Não deu para carregar as doses de hoje" onRetry={() => refetch()}>
        Confira antes de dar um remédio: toque em “Tentar de novo”.
      </ErrorState>
    );
  }
  // Antes da resposta não dá para dizer que não há.
  const doses = data ?? [];
  if (!data || (podeAnotar && doses.length === 0)) return null;

  return (
    <section aria-labelledby="titulo-doses" className="space-y-2 rounded-xl border border-border bg-card p-4">
      <h2 id="titulo-doses" className="flex items-center gap-2 text-lg font-bold">
        <Pill aria-hidden className="size-5 text-muted-foreground" />
        Remédios de hoje
      </h2>
      {doses.length === 0 ? (
        <p className="text-muted-foreground">Nenhum remédio com horário marcado.</p>
      ) : (
        <DayDoses doses={doses} podeAnotar={podeAnotar} onChanged={refetch} />
      )}
    </section>
  );
}
