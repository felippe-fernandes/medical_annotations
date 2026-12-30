"use client";

import type { ExamList } from "@/lib/exams";
import { useQuery } from "@tanstack/react-query";

/** A mesma lista para a seção de exames e para a escolha nos relatórios. */
export function useExams(patientId: string) {
  return useQuery<ExamList>({
    queryKey: ["exams", patientId],
    queryFn: async () => {
      const response = await fetch(`/api/exams?patientId=${patientId}`);
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    },
  });
}
