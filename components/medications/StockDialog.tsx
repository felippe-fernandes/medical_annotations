"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { amount, DEFAULT_ALERT_DAYS, parseStock, stockPhrase, type StockStatus } from "@/lib/stock";
import type { StockRecord } from "@/lib/types/medication";
import { format } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";

const OFFLINE = "Não foi possível salvar. Confira a internet e tente de novo.";

export interface StockTarget {
  id: string;
  nome: string;
  stock?: StockStatus | null;
  stockHistory?: StockRecord[];
}

/** "Quantos há agora?" Serve para a primeira vez e para quando comprar mais. */
export function StockDialog({
  medication,
  onClose,
  onSaved,
}: {
  medication: StockTarget | null;
  onClose: () => void;
  onSaved: () => unknown;
}) {
  return (
    <Dialog open={medication !== null} onOpenChange={(open) => !open && onClose()}>
      {medication && (
        <DialogContent title="Quantidade em casa" description={medication.nome} keepOpen>
          <StockForm
            medication={medication}
            onDone={async () => {
              onClose();
              await onSaved();
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function StockForm({ medication, onDone }: { medication: StockTarget; onDone: () => unknown }) {
  const { stock, stockHistory = [] } = medication;
  const [quantity, setQuantity] = useState("");
  const [perDose, setPerDose] = useState(amount(stock?.perDose ?? 1));
  const [alertDays, setAlertDays] = useState(String(stock?.alertDays ?? DEFAULT_ALERT_DAYS));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const send = async (fields: { quantity: string | null }) => {
    const body = { ...fields, perDose, alertDays };
    const parsed = parseStock(body);
    if (typeof parsed === "string") return setError(parsed);
    setError(undefined);
    setBusy(true);
    try {
      const response = await fetch(`/api/medications/${medication.id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed, tzOffset: new Date().getTimezoneOffset() }),
      });
      if (!response.ok) return setError((await response.json().catch(() => null))?.error ?? OFFLINE);
      toast.success(parsed.quantity === null ? "O app não vai mais avisar." : "Quantidade salva.");
      await onDone();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        send({ quantity });
      }}
    >
      <Field
        label="Quantos há agora?"
        htmlFor="estoque-quantidade"
        hint={`${stock ? `${stockPhrase(stock)} ` : ""}Conte tudo, com o que acabou de comprar. Vale comprimidos, ml ou gotas.`}
      >
        <Input id="estoque-quantidade" inputMode="decimal" autoComplete="off" autoFocus value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Em cada dose" htmlFor="estoque-dose">
          <Input id="estoque-dose" inputMode="decimal" value={perDose} onChange={(e) => setPerDose(e.target.value)} />
        </Field>
        <Field label="Avisar faltando (dias)" htmlFor="estoque-aviso">
          <Input id="estoque-aviso" inputMode="numeric" value={alertDays} onChange={(e) => setAlertDays(e.target.value)} />
        </Field>
      </div>

      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" block disabled={busy}>
        {busy ? "Salvando..." : "Salvar"}
      </Button>
      {stock && (
        <Button variant="ghost" block disabled={busy} onClick={() => send({ quantity: null })}>
          Parar de avisar
        </Button>
      )}

      {stockHistory.length > 0 && (
        <div className="space-y-1 border-t border-border pt-3">
          <h3 className="font-semibold">Informado antes</h3>
          <ul className="space-y-1 text-muted-foreground">
            {stockHistory.map((entry) => (
              <li key={entry.id}>
                {format(new Date(entry.at), "dd/MM 'às' HH:mm")}:{" "}
                {entry.quantity === null ? "parou de avisar" : amount(entry.quantity)}
                {entry.by && ` (${entry.by})`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
