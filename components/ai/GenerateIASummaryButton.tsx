"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { AISummaryDialog } from "./AiSummaryDialog";

interface GerarResumoIAButtonProps {
  patientId: string;
  patientName: string;
}

export function GerarResumoIAButton({ patientId, patientName }: GerarResumoIAButtonProps) {
  const [showDialog, setShowDialog] = useState(false);
  return (
    <>
      <button
        onClick={() => setShowDialog(true)}
        className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
      >
        <Sparkles size={20} />
        <span>Resumo com IA</span>
      </button>

      {showDialog && (
        <AISummaryDialog
          patientId={patientId}
          patientName={patientName}
          onClose={() => setShowDialog(false)}
        />
      )}
    </>
  );
}
