"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { emergencyContact, HEALTH_FIELDS, hasHealth, type HealthInfo as Info } from "@/lib/health";
import { Contact, HeartPulse, Pencil, Phone, Plus, Stethoscope } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const OFFLINE = "Não foi possível salvar. Confira a internet e tente de novo.";

/** Condições, médico e contato na ficha. As alergias ficam no aviso do topo (AllergyAlert). */
export function HealthInfo({ patientId, info, podeEditar }: { patientId: string; info: Info; podeEditar: boolean }) {
  const [editing, setEditing] = useState(false);
  const filled = hasHealth(info);
  const contact = emergencyContact(info);
  const rows = [
    { icon: HeartPulse, label: "Condições de saúde", value: info.condicoes },
    { icon: Stethoscope, label: "Médico de referência", value: info.medicoReferencia },
    { icon: Contact, label: "Contato de emergência", value: contact },
  ].filter((row) => row.value);

  return (
    <section aria-labelledby="titulo-saude" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-saude" className="text-lg font-bold">
          Saúde e contatos
        </h2>
        {podeEditar && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            {filled ? <Pencil aria-hidden /> : <Plus aria-hidden />}
            {filled ? "Editar" : "Adicionar"}
          </Button>
        )}
      </div>

      {!filled ? (
        <p className="rounded-xl border border-dashed border-input p-5 text-center text-muted-foreground">
          {/* "Nada preenchido" não é o mesmo que não ter alergia. */}
          {podeEditar
            ? "Alergias, condições, médico e contato de emergência. Tudo opcional."
            : "Alergias, condições, médico e contato de emergência: nada preenchido. Quem preenche é o Administrador."}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-muted-foreground">Só as alergias foram preenchidas. Elas estão no topo da ficha.</p>
      ) : (
          <dl className="space-y-3 rounded-xl border border-border bg-card p-4">
            {rows.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="whitespace-pre-wrap break-words font-semibold">{value}</dd>
                </div>
              </div>
            ))}
            {info.contatoTelefone && (
              <Button asChild variant="outline" block>
                <a href={`tel:${info.contatoTelefone.replace(/[^\d+]/g, "")}`}>
                  <Phone aria-hidden />
                  Ligar para o contato de emergência
                </a>
              </Button>
            )}
          </dl>
      )}

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent title="Saúde e contatos" keepOpen>
          {editing && <HealthForm patientId={patientId} info={info} onDone={() => setEditing(false)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function HealthForm({ patientId, info, onDone }: { patientId: string; info: Info; onDone: () => void }) {
  const router = useRouter();
  const [fields, setFields] = useState(info);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/patients/${patientId}/health`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      if (!response.ok) return setError((await response.json().catch(() => null))?.error ?? OFFLINE);
      toast.success("Informações salvas.");
      router.refresh();
      onDone();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4">
      {HEALTH_FIELDS.map(({ key, label, max, long, placeholder }) => {
        const Control = long ? Textarea : Input;
        return (
          <Field key={key} label={label} htmlFor={`saude-${key}`}>
            <Control
              id={`saude-${key}`}
              maxLength={max}
              placeholder={placeholder}
              inputMode={key === "contatoTelefone" ? "tel" : undefined}
              value={fields[key] ?? ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                setFields((current) => ({ ...current, [key]: e.target.value }))
              }
            />
          </Field>
        );
      })}
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" block disabled={busy}>
        {busy ? "Salvando..." : "Salvar"}
      </Button>
    </form>
  );
}
