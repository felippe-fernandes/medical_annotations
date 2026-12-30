"use client";

import { ReviewExam } from "@/components/exams/ReviewExam";
import { UploadExam } from "@/components/exams/UploadExam";
import { useExams } from "@/components/exams/useExams";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { resultLine, shortDate, type ExamItem } from "@/lib/exams";
import { Download, FileImage, FileText, ListChecks, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const CONFIRMATION = "EXCLUIR";

/** Os exames na ficha: enviar, abrir, conferir os valores e excluir. O servidor confere o nível. */
export function Exams({ patientId }: { patientId: string }) {
  const { data, error, refetch } = useExams(patientId);
  const [sending, setSending] = useState(false);
  const [reviewing, setReviewing] = useState<ExamItem>();
  const [removing, setRemoving] = useState<ExamItem>();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  // Sem armazenamento e sem exame nenhum, a seção não aparece.
  if (!error && (!data || (!data.enabled && !data.exams.length))) return null;

  const remove = async (exam: ExamItem) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/exams/${exam.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacao: typed }),
      });
      if (!response.ok) throw new Error();
      toast.success("Exame excluído.");
      await refetch();
      setRemoving(undefined);
    } catch {
      toast.error("Não foi possível excluir. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="titulo-exames" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-exames" className="text-lg font-bold">
          Exames
        </h2>
        {data?.podeEnviar && data.enabled && (
          <Button variant="outline" onClick={() => setSending(true)}>
            <Upload aria-hidden />
            Enviar exame
          </Button>
        )}
      </div>

      {error && <p className="text-destructive">Não foi possível carregar os exames. Atualize a tela.</p>}
      {data && data.exams.length === 0 && <p className="text-muted-foreground">Nenhum exame enviado.</p>}
      {data && data.exams.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {data.exams.map((exam) => {
            const Icon = exam.contentType === "application/pdf" ? FileText : FileImage;
            return (
              <li key={exam.id} data-testid="exame" className="space-y-3 p-4">
                <div className="flex gap-3">
                  <Icon aria-hidden className="mt-1 size-6 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <h3 className="break-words font-bold">{exam.kind}</h3>
                    <p className="text-muted-foreground">
                      {shortDate(exam.day)}, {exam.contentType === "application/pdf" ? "PDF" : "foto"}. Enviado por {exam.by}.
                    </p>
                  </div>
                </div>
                {exam.results && exam.results.length > 0 && (
                  <ul>
                    {exam.results.map((result, index) => (
                      <li key={index} className="break-words">
                        {resultLine(result)}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/exams/${exam.id}/file`} target="_blank" rel="noreferrer">
                      <Icon aria-hidden />
                      Abrir
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={`/api/exams/${exam.id}/file?baixar=1`} download>
                      <Download aria-hidden />
                      Baixar
                    </a>
                  </Button>
                  {data.podeEnviar && (
                    <Button variant="outline" size="sm" onClick={() => setReviewing(exam)}>
                      <ListChecks aria-hidden />
                      Valores
                    </Button>
                  )}
                  {data.podeExcluir && (
                    <Button
                      variant="destructive-outline"
                      size="sm"
                      onClick={() => {
                        setTyped("");
                        setRemoving(exam);
                      }}
                    >
                      <Trash2 aria-hidden />
                      Excluir
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {sending && <UploadExam patientId={patientId} onClose={() => setSending(false)} onSaved={refetch} />}
      {reviewing && data && (
        <ReviewExam
          exam={reviewing}
          canRead={reviewing.contentType === "application/pdf" ? data.reading.pdf : data.reading.photo}
          onClose={() => setReviewing(undefined)}
          onSaved={refetch}
        />
      )}
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(undefined)}
        title="Excluir este exame?"
        confirmLabel={busy ? "Excluindo..." : "Apagar para sempre"}
        busy={busy || typed !== CONFIRMATION}
        onConfirm={() => removing && remove(removing)}
      >
        <span className="block">
          O arquivo de {removing?.kind} é apagado de verdade e não vai para a lixeira. Não há como desfazer.
        </span>
        <label className="mt-3 block space-y-2 font-semibold">
          Digite {CONFIRMATION} para confirmar.
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
        </label>
      </ConfirmDialog>
    </section>
  );
}
