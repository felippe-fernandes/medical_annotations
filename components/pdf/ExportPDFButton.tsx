"use client";

import { useExams } from "@/components/exams/useExams";
import { Button } from "@/components/ui/button";
import type { PatientData } from "@/lib/types";
import { FileDown } from "lucide-react";
import { useState } from "react";
import { ExportPDFDialog } from "./ExportPDFDialog";

export function ExportPDFButton({ patientId, patient }: { patientId: string; patient: PatientData }) {
  const [open, setOpen] = useState(false);
  const exams = useExams(patientId).data?.exams;
  // Sem anotação, registro, consulta nem exame não há o que escrever.
  const empty =
    !exams?.length &&
    patient.dailyNotes.length === 0 &&
    !patient.records?.length &&
    !patient.appointments?.some((a) => a.status !== "cancelada");

  return (
    <>
      <Button variant="outline" disabled={empty} onClick={() => setOpen(true)}>
        <FileDown aria-hidden />
        Exportar PDF
      </Button>
      {open && <ExportPDFDialog patientId={patientId} patient={patient} onClose={() => setOpen(false)} />}
    </>
  );
}
