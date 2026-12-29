"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/ui/chips";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { NIVEIS_NA_TELA } from "@/lib/access";
import type { Nivel } from "@/lib/db/scope";
import { UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export interface Person {
  id: string;
  email: string;
  nome: string | null;
  nivel: Nivel;
  pendente: boolean;
  voce: boolean;
}

const OFFLINE = "Não foi possível concluir. Confira a internet e tente de novo.";
const about = (nivel: Nivel) => NIVEIS_NA_TELA.find((n) => n.value === nivel)!;

export function AccessManager({
  patientId,
  creator,
  people,
}: {
  patientId: string;
  creator: { nome: string | null; email: string; voce: boolean };
  people: Person[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [nivel, setNivel] = useState<Nivel>("parente");
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Person | null>(null);

  const send = async (path: string, method: string, body?: object) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/patients/${patientId}/members${path}`, {
        method,
        ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
      });
      const data = await response.json().catch(() => null);
      return { ok: response.ok, data };
    } catch {
      return { ok: false, data: null };
    } finally {
      setBusy(false);
    }
  };

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    setNotice(undefined);
    const to = email.trim();
    const { ok, data } = await send("", "POST", { email: to, nivel });
    if (!ok) return setError(data?.error || OFFLINE);
    setNotice(
      data.emailEnviado
        ? `Convite enviado para ${to}.`
        : `Convite salvo, mas o e-mail não saiu. Avise a pessoa para entrar ou criar a conta com ${to}.`
    );
    setEmail("");
    router.refresh();
  };

  const changeLevel = async (person: Person, value: string) => {
    // Tocar de novo no que já está marcado não muda nada.
    if (!value || value === person.nivel) return;
    const { ok, data } = await send(`/${person.id}`, "PUT", { nivel: value });
    if (!ok) return void toast.error(data?.error || OFFLINE);
    toast.success(`Agora é ${about(value as Nivel).label.toLowerCase()}.`);
    router.refresh();
  };

  const remove = async () => {
    const person = removing!;
    const { ok, data } = await send(`/${person.id}`, "DELETE");
    setRemoving(null);
    if (!ok) return void toast.error(data?.error || OFFLINE);
    toast.success("Acesso removido.");
    router.refresh();
  };

  return (
    <>
      <form onSubmit={invite} className="space-y-4 rounded-xl border border-border bg-card p-4">
        <h2 className="text-lg font-bold">Convidar uma pessoa</h2>
        <Field label="E-mail da pessoa" htmlFor="convite-email" error={error}>
          <Input
            id="convite-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="pessoa@email.com"
          />
        </Field>
        <div className="space-y-2">
          <p className="font-semibold">O que a pessoa vai poder fazer</p>
          <Chips
            label="O que a pessoa vai poder fazer"
            options={NIVEIS_NA_TELA}
            value={nivel}
            onChange={(value) => value && setNivel(value as Nivel)}
          />
          <p className="text-muted-foreground">{about(nivel).explica}</p>
        </div>
        <Button type="submit" size="lg" block disabled={busy}>
          <UserPlus aria-hidden />
          Convidar
        </Button>
        {notice && (
          <p role="status" className="font-semibold">
            {notice}
          </p>
        )}
      </form>

      <section aria-labelledby="pessoas" className="space-y-3">
        <h2 id="pessoas" className="text-lg font-bold">
          Pessoas com acesso
        </h2>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          <li className="space-y-1 p-4">
            <p className="break-words font-bold">
              {creator.nome || creator.email}
              {creator.voce && " (você)"}
            </p>
            {creator.nome && <p className="break-words text-muted-foreground">{creator.email}</p>}
            <p>Admin. Criou o paciente, por isso este acesso não sai.</p>
          </li>
          {people.map((person) => (
            <li key={person.id} data-testid="pessoa" className="space-y-3 p-4">
              <div className="space-y-1">
                <p className="break-words font-bold">
                  {person.nome || person.email}
                  {person.voce && " (você)"}
                </p>
                {person.nome && <p className="break-words text-muted-foreground">{person.email}</p>}
                {person.pendente && <Badge tone="warning">Ainda não entrou</Badge>}
              </div>
              {person.voce ? (
                <p>{about(person.nivel).label}</p>
              ) : (
                <>
                  <Chips
                    label={`Acesso de ${person.nome || person.email}`}
                    options={NIVEIS_NA_TELA}
                    value={person.nivel}
                    onChange={(value) => changeLevel(person, value)}
                  />
                  <Button variant="destructive-outline" disabled={busy} onClick={() => setRemoving(person)}>
                    <UserMinus aria-hidden />
                    Remover acesso
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remover ${removing?.nome || removing?.email}?`}
        confirmLabel="Sim, remover"
        onConfirm={remove}
        busy={busy}
      >
        A pessoa deixa de ver este paciente. O que ela anotou continua guardado. Dá para convidar de novo depois.
      </ConfirmDialog>
    </>
  );
}
