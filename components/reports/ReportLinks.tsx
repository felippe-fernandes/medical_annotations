"use client";

import { ExamPicker } from "@/components/exams/ExamPicker";
import { FocusField } from "@/components/reports/FocusField";
import { useReportFilters } from "@/components/reports/useReportFilters";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { reportAppointments, type AppointmentState } from "@/lib/appointments";
import { formatLocalDate } from "@/lib/dateUtils";
import type { ReportNote } from "@/lib/period";
import { reportRecords, type ReportRecord } from "@/lib/records";
import { DEFAULT_EXPIRY_DAYS, EXPIRY_DAYS, periodLabel, reportUrl, type ReportLinkItem } from "@/lib/report-links";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Copy, Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const OFFLINE = "Não foi possível salvar. Confira a internet e tente de novo.";
const when = (value: string) => format(new Date(value), "dd/MM 'às' HH:mm");

interface Content {
  notes: ReportNote[];
  records: ReportRecord[];
  appointments: AppointmentState[];
  /** O último destaque usado neste paciente. */
  initialFocus?: string;
}

/** Os links para o médico: gerar, ver quando abriram e revogar. */
export function ReportLinks({ patientId, ...content }: { patientId: string } & Content) {
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<ReportLinkItem | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: links = [], error, refetch } = useQuery<ReportLinkItem[]>({
    queryKey: ["report-links", patientId],
    queryFn: async () => {
      const response = await fetch(`/api/report-links?patientId=${patientId}`);
      if (!response.ok) throw new Error(String(response.status));
      return response.json();
    },
  });

  const revoke = async (link: ReportLinkItem) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/report-links/${link.id}`, { method: "DELETE" });
      if (!response.ok) return void toast.error(OFFLINE);
      toast.success("Link revogado.");
      await refetch();
    } catch {
      toast.error(OFFLINE);
    } finally {
      setBusy(false);
      setRevoking(null);
    }
  };

  return (
    <div className="space-y-2">
      <Button variant="outline" block onClick={() => setCreating(true)}>
        <Link2 aria-hidden />
        Link para o médico
      </Button>

      {error && <p className="text-destructive">Não foi possível carregar os links. Atualize a tela.</p>}
      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((link) => (
            <li key={link.id} data-testid="link-medico" className="space-y-2 rounded-xl border border-border bg-card p-4">
              <p className="font-semibold">Relatório de {periodLabel(link)}</p>
              <p>
                Vale até {when(link.expiresAt)}
                {link.by && `. Gerado por ${link.by}`}
              </p>
              <p className="text-muted-foreground">
                {link.lastOpenedAt
                  ? `Aberto ${link.opens === 1 ? "1 vez" : `${link.opens} vezes`}, a última em ${when(link.lastOpenedAt)}.`
                  : "Ainda não foi aberto."}
              </p>
              <Button variant="outline" size="sm" onClick={() => setRevoking(link)}>
                Revogar
              </Button>
            </li>
          ))}
        </ul>
      )}

      {creating && <CreateLink patientId={patientId} {...content} onClose={() => setCreating(false)} onCreated={refetch} />}

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title="Revogar este link?"
        confirmLabel="Revogar"
        busy={busy}
        onConfirm={() => revoking && revoke(revoking)}
      >
        Quem tem o endereço não consegue mais abrir. O que já foi baixado continua com quem baixou.
      </ConfirmDialog>
    </div>
  );
}

function CreateLink({
  patientId,
  notes,
  records,
  appointments,
  initialFocus = "",
  onClose,
  onCreated,
}: { patientId: string; onClose: () => void; onCreated: () => unknown } & Content) {
  const { fields, range, tags, custom, invalid, empty } = useReportFilters(
    notes,
    appointments.filter((a) => a.status === "realizada").map((a) => a.date),
    (period, today) => reportAppointments(appointments, period, today).any || reportRecords(records, period).length > 0
  );
  const [days, setDays] = useState(String(DEFAULT_EXPIRY_DAYS));
  const [examIds, setExamIds] = useState<string[]>([]);
  const [focus, setFocus] = useState(initialFocus);
  const [url, setUrl] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const half = custom && Boolean(range.start) !== Boolean(range.end);

  const create = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const response = await fetch("/api/report-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          start: range.start,
          end: range.end || formatLocalDate(new Date()),
          tags,
          examIds,
          focus: focus.trim(),
          days: Number(days),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) return setError(data?.error ?? OFFLINE);
      setUrl(reportUrl(window.location.origin, data.token));
      await onCreated();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url!);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não deu para copiar. Toque no endereço e copie.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Link para o médico"
        description={url ? "Link pronto" : "Abre sem conta, só o relatório deste paciente."}
        keepOpen={!!url}
        footer={
          !url && (
            <Button size="lg" className="flex-1" disabled={busy || invalid || half || (empty && !examIds.length)} onClick={create}>
              <Link2 aria-hidden />
              {busy ? "Gerando..." : "Gerar link"}
            </Button>
          )
        }
      >
        {url ? (
          <div className="space-y-3">
            <p className="font-semibold text-warning">
              Envie agora: depois de fechar, o app não mostra este endereço de novo.
            </p>
            <p>Quem tiver o endereço consegue ver o relatório até ele vencer ou ser revogado.</p>
            <input aria-label="Endereço do link" readOnly value={url} onFocus={(e) => e.target.select()} className={inputClass} />
            <Button size="lg" block onClick={copy}>
              <Copy aria-hidden />
              Copiar link
            </Button>
            {typeof navigator.share === "function" && (
              <Button variant="outline" size="lg" block onClick={() => navigator.share({ url }).catch(() => {})}>
                <Share2 aria-hidden />
                Enviar por outro app
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {fields}
            <ExamPicker patientId={patientId} chosen={examIds} onChange={setExamIds} />
            <FocusField label="O que o médico deve ver primeiro?" value={focus} onChange={setFocus} />
            <div className="space-y-2">
              <h3 className="font-semibold">O link vale por</h3>
              <Chips
                label="O link vale por"
                value={days}
                onChange={(value) => value && setDays(value)}
                options={EXPIRY_DAYS.map((n) => ({ value: String(n), label: n === 1 ? "1 dia" : `${n} dias` }))}
              />
            </div>
            {half && <p className="text-warning">Preencha as duas datas.</p>}
            {error && (
              <p role="alert" className="font-semibold text-destructive">
                {error}
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
