"use client";

import { formatLocalDate } from "@/lib/dateUtils";
import type { TodayPatient } from "@/lib/types/today";
import { useEffect, useState } from "react";

/** Só tem pacientes como parente: a navegação não oferece "Anotar". O servidor recusa de todo jeito. */
export function useViewOnly(signedOut: boolean) {
  const [viewOnly, setViewOnly] = useState(false);

  useEffect(() => {
    if (signedOut) return;
    let cancelled = false;
    fetch(`/api/today?date=${formatLocalDate(new Date())}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const patients: TodayPatient[] = data?.patients ?? [];
        if (!cancelled) setViewOnly(patients.length > 0 && patients.every((p) => p.podeAnotar === false));
      })
      .catch(() => {}); // Sem resposta, o botão fica; ao tocar, a tela explica.
    return () => {
      cancelled = true;
    };
  }, [signedOut]);

  return viewOnly;
}
