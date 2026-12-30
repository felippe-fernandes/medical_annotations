"use client";

import { useExams } from "@/components/exams/useExams";
import { shortDate } from "@/lib/exams";

/** Nenhum exame entra num relatório sem ser marcado aqui. */
export function ExamPicker({
  patientId,
  chosen,
  onChange,
}: {
  patientId: string;
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  const exams = useExams(patientId).data?.exams ?? [];
  if (!exams.length) return null;

  return (
    <fieldset className="space-y-1">
      <legend className="font-semibold">Exames (opcional)</legend>
      <p className="text-sm text-muted-foreground">Entram só os que você marcar.</p>
      {exams.map((exam) => (
        <label key={exam.id} className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={chosen.includes(exam.id)}
            onChange={(e) =>
              onChange(e.target.checked ? [...chosen, exam.id] : chosen.filter((id) => id !== exam.id))
            }
          />
          <span className="break-words">
            {exam.kind}, {shortDate(exam.day)}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
