"use client";

import { FocusField } from "@/components/reports/FocusField";
import { useReportFilters } from "@/components/reports/useReportFilters";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { downloadSummaryPdf } from "@/lib/ai/summaryPdf";
import { authClient } from "@/lib/auth/client";
import { capture } from "@/lib/observability/client";
import type { ReportNote } from "@/lib/period";
import { Copy, Eye, FileDown, Pencil, Sparkles } from "lucide-react";
import { useState } from "react";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from "sonner";

interface AISummaryDialogProps {
  patientId: string;
  patientName: string;
  notes: ReportNote[];
  /** Dias das consultas marcadas como realizadas. */
  consultDays?: string[];
  /** O último destaque usado neste paciente. */
  initialFocus?: string;
  /** Avisa com que destaque o resumo saiu, para a próxima vez já vir com ele. */
  onGenerated?: (focus: string) => void;
  onClose: () => void;
}

export function AISummaryDialog({ patientId, patientName, notes, consultDays, initialFocus = "", onGenerated, onClose }: AISummaryDialogProps) {
  const { fields, range, tags, invalid, empty } = useReportFilters(notes, consultDays);
  const [resumo, setResumo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notesCount, setNotesCount] = useState<number>(0);
  const [isEditing, setIsEditing] = useState(false);
  const [focus, setFocus] = useState(initialFocus);

  const handleGenerateResumo = async () => {
    setLoading(true);
    setError(null);
    setResumo(null);

    try {
      const response = await fetch("/api/ai/resumo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patientId,
          startDate: range.start || null,
          endDate: range.end || null,
          tags: tags.length > 0 ? tags : null,
          focus: focus.trim(),
        }),
      });

      if (response.status === 401) {
        try {
          await authClient.signOut();
        } finally {
          window.location.href = "/login";
        }
        return;
      }

      // Quando a hospedagem corta a requisição, a resposta não é JSON.
      const data = await response.json().catch(() => null);

      if (!response.ok || !data) {
        throw new Error(
          data?.error || "O resumo não chegou. Escolha um período menor e gere de novo."
        );
      }

      setResumo(data.resumo);
      setNotesCount(data.notesCount);
      onGenerated?.(focus.trim());
    } catch (err) {
      setError(
        err instanceof TypeError || !(err instanceof Error)
          ? "Sem resposta do servidor. Confira a internet e gere de novo."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyResumo = async () => {
    try {
      await navigator.clipboard.writeText(resumo!);
      toast.success("Resumo copiado.");
    } catch {
      toast.error("Não deu para copiar. Use “Baixar PDF” ou selecione o texto.");
    }
  };

  const handleDownloadPDF = async () => {
    try {
      await downloadSummaryPdf(resumo!, patientName);
      capture("pdf_exportado");
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente de novo.");
    }
  };

  const footer = resumo ? (
    <>
      <Button variant="outline" className="flex-1" onClick={handleCopyResumo}>
        <Copy aria-hidden />
        Copiar
      </Button>
      <Button className="flex-1" onClick={handleDownloadPDF}>
        <FileDown aria-hidden />
        Baixar PDF
      </Button>
    </>
  ) : (
    <Button size="lg" className="flex-1" disabled={loading || invalid || empty} onClick={handleGenerateResumo}>
      <Sparkles aria-hidden />
      {loading ? "Gerando..." : error ? "Tentar de novo" : "Gerar resumo"}
    </Button>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Resumo com IA" description={patientName} footer={footer} keepOpen={loading || resumo !== null} className="sm:w-[min(48rem,calc(100vw-2rem))]">
        {loading ? (
          <div role="status" className="space-y-3">
            <p className="font-semibold">Gerando o resumo. Pode levar um minuto.</p>
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : resumo === null ? (
          <div className="space-y-4">
            {fields}
            <FocusField label="O que você quer destacar neste resumo?" value={focus} onChange={setFocus} />
            {error && <ErrorState title="O resumo não foi gerado">{error}</ErrorState>}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-lg border border-warning bg-warning-soft p-3 text-warning">
              {`Feito por IA com base em ${notesCount} ${notesCount === 1 ? "anotação" : "anotações"}. Confira antes de mostrar ao médico.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsEditing(!isEditing)}>
                {isEditing ? <Eye aria-hidden /> : <Pencil aria-hidden />}
                {isEditing ? "Ver o resultado" : "Editar o texto"}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setResumo(null)}>
                Mudar o período
              </Button>
            </div>

            {isEditing ? (
              <Textarea
                aria-label="Texto do resumo"
                value={resumo}
                onChange={(e) => setResumo(e.target.value)}
                // Do tamanho do texto, para não criar uma rolagem dentro da outra.
                rows={resumo.split("\n").length + 4}
                className="field-sizing-content"
              />
            ) : (
              <div className="break-words">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            h1: ({ children }) => (
                              <h1 className="text-2xl font-bold mt-6 mb-3 text-primary border-b border-primary pb-2">
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="mt-5 mb-2 text-xl font-bold text-primary">
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-lg font-bold mt-4 mb-2 text-primary">
                                {children}
                              </h3>
                            ),
                            h4: ({ children }) => (
                              <h4 className="text-base font-bold mt-3 mb-1.5 text-primary">
                                {children}
                              </h4>
                            ),
                            p: ({ children }) => (
                              <p className="text-foreground mb-3 leading-relaxed">
                                {children}
                              </p>
                            ),
                            strong: ({ children }) => (
                              <strong className="font-bold text-foreground">
                                {children}
                              </strong>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-none space-y-1.5 mb-3 ml-0">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal space-y-1.5 mb-3 ml-6">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => (
                              <li className="text-foreground pl-1 before:content-['•'] before:mr-2 before:text-primary">
                                {children}
                              </li>
                            ),
                            table: ({ children }) => (
                              <div className="mb-4 overflow-x-auto">
                                <table className="min-w-full border-collapse border border-border">
                                  {children}
                                </table>
                              </div>
                            ),
                            thead: ({ children }) => (
                              <thead className="bg-card">
                                {children}
                              </thead>
                            ),
                            th: ({ children }) => (
                              <th className="border border-border px-2 py-2 align-top text-left font-bold text-primary">
                                {children}
                              </th>
                            ),
                            td: ({ children }) => (
                              <td className="border border-border px-2 py-2 align-top text-foreground">
                                {children}
                              </td>
                            ),
                            hr: () => (
                              <hr className="my-6 border-border" />
                            ),
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-4 border-primary pl-4 py-2 my-4 italic text-foreground bg-card">
                                {children}
                              </blockquote>
                            ),
                            code: ({ inline, children }: any) =>
                              inline ? (
                                <code className="bg-card text-primary px-1.5 py-0.5 rounded text-sm font-mono">
                                  {children}
                                </code>
                              ) : (
                                <code className="block bg-card text-foreground p-4 rounded my-3 text-sm font-mono overflow-x-auto">
                                  {children}
                                </code>
                              )
                          }}
                        >
                          {resumo}
                        </ReactMarkdown>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
