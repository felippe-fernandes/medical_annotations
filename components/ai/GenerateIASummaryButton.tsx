"use client";

import { Button } from "@/components/ui/button";
import type { ReportNote } from "@/lib/period";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { AISummaryDialog } from "./AiSummaryDialog";

export function GerarResumoIAButton(props: {
  patientId: string;
  patientName: string;
  notes: ReportNote[];
  consultDays?: string[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" disabled={props.notes.length === 0} onClick={() => setOpen(true)}>
        <Sparkles aria-hidden />
        Resumo com IA
      </Button>
      {open && <AISummaryDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}
