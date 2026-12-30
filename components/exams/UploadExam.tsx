"use client";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/DateTimeFields";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, inputClass } from "@/components/ui/field";
import { formatLocalDate } from "@/lib/dateUtils";
import { MAX_EXAM_BYTES, TOO_BIG } from "@/lib/exams";
import { Upload } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

/** O lado maior da foto depois de comprimida: ainda dá para ler letra miúda de laudo. */
const PHOTO_SIDE = 2200;

/** A foto sai em JPG e menor, e sem os metadados (local, aparelho). O PDF vai como está. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "application/pdf") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  // PNG transparente viraria fundo preto no JPG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("foto"))), "image/jpeg", 0.82)
  );
}

export function UploadExam({ patientId, onClose, onSaved }: { patientId: string; onClose: () => void; onSaved: () => unknown }) {
  const [kind, setKind] = useState("");
  const [day, setDay] = useState(formatLocalDate(new Date()));
  const [invalidDay, setInvalidDay] = useState(false);
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    if (!file) return setError("Escolha o arquivo.");
    setBusy(true);
    try {
      const content = await prepare(file).catch(() => null);
      if (!content) return setError("Este formato de foto não abre neste aparelho. Envie em JPG, PNG ou PDF.");
      if (content.size > MAX_EXAM_BYTES) return setError(TOO_BIG);
      const form = new FormData();
      form.set("patientId", patientId);
      form.set("kind", kind);
      form.set("day", day);
      form.set("file", content, "exame");
      const response = await fetch("/api/exams", { method: "POST", body: form });
      if (!response.ok) {
        return setError((await response.json().catch(() => null))?.error ?? "Não foi possível enviar. Tente de novo.");
      }
      toast.success("Exame enviado.");
      await onSaved();
      onClose();
    } catch {
      setError("Não foi possível enviar. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Enviar exame" keepOpen>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Arquivo (foto ou PDF)" htmlFor="exame-arquivo" hint="Até 4 MB. A foto é reduzida antes de enviar.">
            <input
              id="exame-arquivo"
              type="file"
              accept="image/*,application/pdf"
              required
              className={inputClass}
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </Field>
          <Field label="Que exame é" htmlFor="exame-tipo">
            <Input id="exame-tipo" required maxLength={80} value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Ex: Hemograma" />
          </Field>
          <Field label="Data do exame" htmlFor="exame-data">
            <DateField id="exame-data" required value={day} onChange={setDay} onInvalidChange={setInvalidDay} className={inputClass} />
          </Field>
          {error && (
            <p role="alert" className="font-semibold text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" block disabled={busy || invalidDay || !day}>
            <Upload aria-hidden />
            {busy ? "Enviando..." : "Enviar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
