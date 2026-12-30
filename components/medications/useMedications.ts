"use client";

import { authClient } from "@/lib/auth/client";
import type { Medication } from "@/lib/types/medication";
import { useQuery } from "@tanstack/react-query";

/** A lista de um paciente, a mesma para a seção de medicamentos e para o aviso de acabando. */
export function useMedications(patientId: string) {
  return useQuery<Medication[]>({
    queryKey: ["medications", patientId],
    queryFn: async () => {
      const response = await fetch(`/api/medications?patientId=${patientId}`);

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } catch (error) {
          console.error("Erro ao fazer logout:", error);
        } finally {
          window.location.href = "/login";
        }
        throw new Error("Unauthorized");
      }

      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`);
      }

      return response.json();
    },
  });
}
