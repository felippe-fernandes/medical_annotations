"use client";

import { Button } from "@/components/ui/button";
import type { ReportNote } from "@/lib/period";
import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AISummaryDialog } from "./AiSummaryDialog";

export function GerarResumoIAButton({ initialFocus = "", ...props }: {
  patientId: string;
  patientName: string;
  notes: ReportNote[];
  consultDays?: string[];
  initialFocus?: string;
}) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(initialFocus);
  const router = useRouter();

  return (
    <>
      <Button variant="outline" disabled={props.notes.length === 0} onClick={() => setOpen(true)}>
        <Sparkles aria-hidden />
        Resumo com IA
      </Button>
      {open && (
        <AISummaryDialog
          {...props}
          initialFocus={focus}
          onGenerated={(used) => {
            setFocus(used);
            // O link para o médico, na mesma ficha, passa a sugerir este destaque.
            router.refresh();
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
