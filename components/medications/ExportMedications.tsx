"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ListSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { formatLocalDate } from "@/lib/dateUtils";
import type { Section } from "@/lib/medication-export";
import { Copy, Download, MessageCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface Export {
  patient: string;
  day: string;
  sections: Section[];
  text: string;
}

/**
 * A mensagem é buscada ao abrir, antes do toque em copiar ou enviar: o Safari só deixa usar a
 * área de transferência e o compartilhamento dentro do próprio toque.
 */
export function ExportMedications({ patientId }: { patientId: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Export>();
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setOpen(true);
    setData(undefined);
    setFailed(false);
    try {
      const response = await fetch(`/api/patients/${patientId}/medications-export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: formatLocalDate(new Date()) }),
      });
      if (!response.ok) throw new Error();
      setData(await response.json());
    } catch {
      setFailed(true);
    }
  };

  const copy = async ({ text }: Export) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Texto copiado. É só colar na conversa.");
    } catch {
      toast.error("Não deu para copiar. Selecione o texto da prévia e copie.");
    }
  };

  // Pelo compartilhamento do aparelho o texto não passa por endereço nenhum; o wa.me é a saída
  // de quem não tem esse recurso.
  const send = async ({ text }: Export) => {
    if (!navigator.share) {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
      return;
    }
    try {
      await navigator.share({ text });
    } catch (error) {
      // Fechar a folha de compartilhamento não é erro.
      if ((error as Error).name !== "AbortError") toast.error("Não deu para enviar. Use “Copiar texto”.");
    }
  };

  const pdf = async ({ patient, day, sections }: Export) => {
    try {
      const { saveMedicationPdf } = await import("@/lib/medication-pdf");
      saveMedicationPdf(patient, day, sections);
    } catch {
      toast.error("Não deu para gerar o PDF. Tente de novo.");
    }
  };

  return (
    <>
      <Button variant="outline" onClick={load}>
        <Share2 aria-hidden />
        Exportar remédios
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Exportar remédios">
          {failed ? (
            <ErrorState title="Não deu para montar a lista" onRetry={load}>
              Confira a internet e toque em “Tentar de novo”.
            </ErrorState>
          ) : !data ? (
            <ListSkeleton rows={2} label="Montando a lista" />
          ) : (
            <div className="space-y-3">
              <Button size="lg" block onClick={() => send(data)}>
                <MessageCircle aria-hidden />
                Enviar pelo WhatsApp
              </Button>
              <Button variant="outline" size="lg" block onClick={() => copy(data)}>
                <Copy aria-hidden />
                Copiar texto
              </Button>
              <Button variant="outline" size="lg" block onClick={() => pdf(data)}>
                <Download aria-hidden />
                Baixar PDF
              </Button>
              <h3 className="pt-1 font-bold">Prévia da mensagem</h3>
              <p data-testid="previa" className="whitespace-pre-wrap break-words rounded-xl border border-border bg-muted p-3">
                {data.text}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
