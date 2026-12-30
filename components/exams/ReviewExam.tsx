"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { MAX_RESULTS, shortDate, type ExamItem, type ExamResult } from "@/lib/exams";
import { FileText, Plus, ScanText, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

type Row = { key: number; name: string; value: string; unit: string; reference: string };

let nextKey = 0;
const toRow = (result?: ExamResult): Row => ({
  key: nextKey++,
  name: result?.name ?? "",
  value: result?.value ?? "",
  unit: result?.unit ?? "",
  reference: result?.reference ?? "",
});

const FIELDS = [
  { id: "name", label: "Item" },
  { id: "value", label: "Valor" },
  { id: "unit", label: "Unidade" },
  { id: "reference", label: "Referência" },
] as const;

/** A pessoa confere o que a IA propôs, ou digita. Só o botão do fim grava. */
export function ReviewExam({
  exam,
  canRead,
  onClose,
  onSaved,
}: {
  exam: ExamItem;
  canRead: boolean;
  onClose: () => void;
  onSaved: () => unknown;
}) {
  const [rows, setRows] = useState(() => (exam.results ?? []).map(toRow));
  const [reading, setReading] = useState(false);
  const [proposed, setProposed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const read = async () => {
    setMessage(undefined);
    setReading(true);
    try {
      const response = await fetch(`/api/exams/${exam.id}/read`, { method: "POST" });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setMessage(data?.error ?? "Não deu para ler agora.");
      setRows((data.results as ExamResult[]).map(toRow));
      setProposed(data.results.length > 0);
      if (!data.results.length) setMessage("A IA não encontrou valores neste arquivo. Dá para digitar à mão.");
      else if (data.partial) setMessage("O arquivo é longo: só o começo foi lido. Confira o que falta.");
    } catch {
      setMessage("Não deu para ler. Confira a internet e tente de novo.");
    } finally {
      setReading(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/exams/${exam.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results: rows }),
      });
      if (!response.ok) throw new Error();
      toast.success("Valores salvos.");
      await onSaved();
      onClose();
    } catch {
      toast.error("Não foi possível salvar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Valores do exame"
        description={`${exam.kind}, ${shortDate(exam.day)}`}
        keepOpen
        footer={
          <Button size="lg" className="flex-1" disabled={busy || reading} onClick={save}>
            {busy ? "Salvando..." : "Confirmar e salvar"}
          </Button>
        }
      >
        <div className="space-y-4">
          <Button asChild variant="outline" block>
            <a href={`/api/exams/${exam.id}/file`} target="_blank" rel="noreferrer">
              <FileText aria-hidden />
              Ver o arquivo para conferir
            </a>
          </Button>
          {canRead && (
            <div className="space-y-1">
              <Button variant="outline" block disabled={reading} onClick={read}>
                <ScanText aria-hidden />
                {reading ? "Lendo..." : "Ler com IA"}
              </Button>
              <p className="text-sm text-muted-foreground">
                O conteúdo vai para a Groq, o serviço de IA do app. A leitura pode errar e nada é salvo sem você confirmar.
              </p>
            </div>
          )}
          {message && <p role="status" className="font-semibold text-warning">{message}</p>}
          {proposed && (
            <p role="status" className="font-semibold">
              Proposta da IA: confira cada linha com o arquivo. Valor em branco é o que não foi lido.
            </p>
          )}

          <ul className="space-y-3">
            {rows.map((row, index) => (
              <li key={row.key} data-testid="valor" className="grid grid-cols-2 gap-2 border-b border-border pb-3">
                {FIELDS.map(({ id, label }) => (
                  <label key={id} className="space-y-1 text-sm font-semibold">
                    {label}
                    <Input
                      value={row[id]}
                      placeholder={id === "value" ? "não lido" : undefined}
                      onChange={(e) => setRows(rows.map((other, i) => (i === index ? { ...other, [id]: e.target.value } : other)))}
                    />
                  </label>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="col-span-2 justify-self-end"
                  onClick={() => setRows(rows.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden />
                  Tirar linha
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="outline" block disabled={rows.length >= MAX_RESULTS} onClick={() => setRows([...rows, toRow()])}>
            <Plus aria-hidden />
            Adicionar valor
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
