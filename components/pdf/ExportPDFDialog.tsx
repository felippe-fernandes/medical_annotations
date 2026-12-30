"use client";

import { useReportFilters } from "@/components/reports/useReportFilters";
import { reportAppointments } from "@/lib/appointments";
import { reportRecords } from "@/lib/records";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatLocalDate, parseDateToLocal, parseLocalDate } from "@/lib/dateUtils";
import { capture } from "@/lib/observability/client";
import { generatePatientPDF, type PDFExportOptions } from "@/lib/pdf-export";
import type { PatientData } from "@/lib/types";
import { FileDown } from "lucide-react";
import { toast } from "sonner";

export function ExportPDFDialog({ patient, onClose }: { patient: PatientData; onClose: () => void }) {
  const notes = patient.dailyNotes.map((note) => ({ day: formatLocalDate(parseDateToLocal(note.data)), tags: note.tags }));
  const { fields, range, tags, custom, invalid, empty } = useReportFilters(
    notes,
    patient.appointments?.filter((a) => a.status === "realizada").map((a) => a.date),
    (period, today) =>
      reportAppointments(patient.appointments ?? [], period, today).any ||
      reportRecords(patient.records ?? [], period).length > 0
  );
  // O PDF só filtra com as duas datas: com uma só, sairia tudo sem avisar.
  const half = custom && Boolean(range.start) !== Boolean(range.end);

  const handleExport = () => {
    const options: PDFExportOptions = {};
    if (range.start) options.startDate = parseLocalDate(range.start);
    if (range.end) options.endDate = parseLocalDate(range.end);
    if (tags.length > 0) options.tags = tags;

    try {
      generatePatientPDF(patient, options);
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
      return;
    }
    capture("pdf_exportado");
    toast.success("PDF baixado.");
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Exportar PDF"
        description={patient.nome}
        footer={
          <Button size="lg" className="flex-1" disabled={invalid || half || empty} onClick={handleExport}>
            <FileDown aria-hidden />
            Baixar PDF
          </Button>
        }
      >
        <div className="space-y-3">
          {fields}
          {half && <p className="text-warning">Preencha as duas datas.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
