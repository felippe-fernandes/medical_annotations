"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { ExportPDFDialog } from "./ExportPDFDialog";
import type { PatientData } from "@/lib/types";

interface ExportPDFButtonProps {
  patient: PatientData;
}

export function ExportPDFButton({ patient }: ExportPDFButtonProps) {
  const [showDialog, setShowDialog] = useState(false);

  return (
    <>
      <button
        onClick={() =>setShowDialog(true)}
        className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
      >
        <Download size={20} />
        <span>Exportar PDF</span>
      </button>

      {showDialog && (
        <ExportPDFDialog
          patient={patient}
          onClose={() => setShowDialog(false)}
        />
      )}
    </>
  );
}
