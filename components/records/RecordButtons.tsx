"use client";

import { RECORD_ICONS } from "@/components/records/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { enabledTypes, parseRecord, TEXT_MAX, unusual, type RecordType } from "@/lib/records";
import { cn } from "@/lib/utils/cn";
import { useState } from "react";
import { toast } from "sonner";

const OFFLINE = "Não foi possível registrar. Confira a internet e tente de novo.";

/** Um toque abre, o segundo registra. */
export function RecordButtons({
  patientId,
  types,
  onSaved,
}: {
  patientId: string;
  types: string[];
  onSaved: () => unknown;
}) {
  const [open, setOpen] = useState<RecordType | null>(null);

  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
        {enabledTypes(types).map((type) => {
          const Icon = RECORD_ICONS[type.key];
          return (
            <button
              key={type.key}
              type="button"
              onClick={() => setOpen(type)}
              className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border border-input bg-card p-2 text-center text-sm font-semibold hover:bg-muted"
            >
              <Icon aria-hidden className={cn("size-6 text-primary", type.key === "intercorrencia" && "text-warning")} />
              {type.label}
            </button>
          );
        })}
      </div>

      <Dialog open={open !== null} onOpenChange={(value) => !value && setOpen(null)}>
        {open && (
          <DialogContent title={open.label} keepOpen={open.input === "texto"}>
            <RecordForm
              patientId={patientId}
              type={open}
              onDone={async () => {
                setOpen(null);
                await onSaved();
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function RecordForm({ patientId, type, onDone }: { patientId: string; type: RecordType; onDone: () => unknown }) {
  const [value, setValue] = useState("");
  const [value2, setValue2] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** O aviso de número incomum já foi mostrado: o próximo toque salva. */
  const [warning, setWarning] = useState<string | null>(null);

  const send = async (fields: { value?: string | number; value2?: string; text?: string }) => {
    const record = parseRecord({ type: type.key, ...fields });
    if (typeof record === "string") return setError(record);
    setError(undefined);
    const odd = unusual(record);
    if (odd && !warning) return setWarning(odd);

    setBusy(true);
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...record, patientId, offset: new Date().getTimezoneOffset() }),
      });
      if (!response.ok) return setError((await response.json().catch(() => null))?.error ?? OFFLINE);
      toast.success(`${type.label} registrado.`);
      await onDone();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  };

  const change = (set: (next: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    set(event.target.value);
    setWarning(null);
    setError(undefined);
  };
  const number = { autoComplete: "off", inputMode: type.decimals ? "decimal" : "numeric" } as const;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        send({ value, value2, text });
      }}
    >
      {type.input === "pressao" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Máxima" htmlFor="registro-maxima">
            <Input {...number} id="registro-maxima" autoFocus placeholder="120" value={value} onChange={change(setValue)} />
          </Field>
          <Field label="Mínima" htmlFor="registro-minima">
            <Input {...number} id="registro-minima" placeholder="80" value={value2} onChange={change(setValue2)} />
          </Field>
        </div>
      )}

      {type.input === "numero" && (
        <Field label={`${type.label} (${type.unit})`} htmlFor="registro-valor">
          <Input {...number} id="registro-valor" autoFocus value={value} onChange={change(setValue)} />
        </Field>
      )}

      {type.input === "escala" && (
        <fieldset>
          <legend className="mb-2 text-muted-foreground">0 é sem dor, 10 é a pior dor.</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: 11 }, (_, score) => (
              <Button key={score} variant="outline" size="lg" disabled={busy} onClick={() => send({ value: score })}>
                {score}
              </Button>
            ))}
          </div>
        </fieldset>
      )}

      {type.input === "opcao" && (
        <div className="space-y-2">
          {type.options!.map((option) => (
            <Button key={option} variant="outline" size="lg" block disabled={busy} onClick={() => send({ text: option })}>
              {option}
            </Button>
          ))}
        </div>
      )}

      {type.input === "texto" && (
        <Field label="O que aconteceu?" htmlFor="registro-texto">
          <Textarea id="registro-texto" autoFocus maxLength={TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      )}

      {warning && (
        <p role="alert" className="rounded-lg border border-warning p-3 font-semibold text-warning">
          {warning}
        </p>
      )}
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}

      {type.input === "marca" ? (
        <Button type="submit" size="lg" block disabled={busy}>
          Registrar {type.label.toLowerCase()}
        </Button>
      ) : (
        type.input !== "escala" &&
        type.input !== "opcao" && (
          <Button type="submit" size="lg" block disabled={busy}>
            {busy ? "Salvando..." : warning ? "Salvar assim mesmo" : "Salvar"}
          </Button>
        )
      )}
    </form>
  );
}
