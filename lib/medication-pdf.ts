import { exportDay, type Section } from "@/lib/medication-export";
import { sanitizeFileName } from "@/lib/utils/security";
import { jsPDF } from "jspdf";

/** A mesma lista da mensagem, em uma folha para imprimir ou anexar. */
export function saveMedicationPdf(patient: string, day: string, sections: Section[]) {
  const doc = new jsPDF();
  const margin = 20;
  const width = doc.internal.pageSize.getWidth() - 2 * margin;
  let y = 20;

  const write = (text: string, size: number, bold = false, indent = 0) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    for (const part of doc.splitTextToSize(text, width - indent) as string[]) {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.text(part, margin + indent, y);
      y += size * 0.5;
    }
  };

  write(`Remédios de ${patient}`, 18, true);
  write(`Gerado em ${exportDay(day)} pelo Medical Notes`, 10);
  for (const { title, lines } of sections) {
    y += 6;
    // O título não fica sozinho no pé da página.
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    write(title, 14, true);
    for (const text of lines) write(`• ${text}`, 12, false, 2);
  }
  if (!sections.length) write("Nenhum remédio cadastrado.", 12);

  doc.save(`${sanitizeFileName(patient)}_remedios_${day}.pdf`);
}
