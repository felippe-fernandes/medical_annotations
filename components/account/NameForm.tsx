"use client";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { authClient, authErrorMessage, OFFLINE_MESSAGE } from "@/lib/auth/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

/** O nome que aparece em "Anotado por" para quem divide um paciente. */
export function NameForm({ name, title }: { name: string; title?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) return setError("Digite como quer ser chamada ou chamado.");
    setError(undefined);
    setBusy(true);
    try {
      const { error } = await authClient.updateUser({ name: value.trim() });
      if (error) return setError(authErrorMessage(error));
      toast.success("Nome salvo.");
      router.refresh();
    } catch {
      setError(OFFLINE_MESSAGE);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-border bg-card p-4">
      {title && <h2 className="text-lg font-bold">{title}</h2>}
      <Field
        label="Seu nome"
        htmlFor="seu-nome"
        hint="Aparece em “Anotado por” para quem cuida do mesmo paciente."
        error={error}
      >
        <Input id="seu-nome" autoComplete="name" maxLength={60} value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <Button type="submit" variant="outline" block disabled={busy}>
        Salvar nome
      </Button>
    </form>
  );
}
