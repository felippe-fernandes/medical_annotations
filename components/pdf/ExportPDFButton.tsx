"use client";

import { Button } from "@/components/ui/button";
import type { PatientData } from "@/lib/types";
import { FileDown } from "lucide-react";
import { useState } from "react";
import { ExportPDFDialog } from "./ExportPDFDialog";

export function ExportPDFButton({ patient }: { patient: PatientData }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" disabled={patient.dailyNotes.length === 0} onClick={() => setOpen(true)}>
        <FileDown aria-hidden />
        Exportar PDF
      </Button>
      {open && <ExportPDFDialog patient={patient} onClose={() => setOpen(false)} />}
    </>
  );
}
