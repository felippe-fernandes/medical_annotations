"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/states";
import type { TrashItem } from "@/lib/db/trash";
import { ArchiveRestore, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

// Repetido aqui para não levar o Prisma para o navegador; o servidor confere de novo.
const CONFIRMATION = "EXCLUIR";

export function TrashList({ items }: { items: TrashItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [purging, setPurging] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  const send = async (item: TrashItem, init: RequestInit, done: string) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/trash/${item.kind}/${item.id}`, init);
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error || "Não foi possível concluir");
        return;
      }
      setPurging(null);
      setTyped("");
      toast.success(done);
      router.refresh();
    } catch {
      setError("Não foi possível concluir. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState icon={Trash2} title="A lixeira está vazia">
        O que você excluir aparece aqui, para restaurar quando quiser.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="rounded-lg bg-destructive-soft p-3 text-destructive">
          {error}
        </p>
      )}
      {items.map((item) => (
        <div key={item.id} data-testid="trash-item" className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold break-words">{item.title}</h2>
            <p>{item.detail}</p>
            <p className="text-sm text-muted-foreground">
              {`Excluído em ${new Date(item.deletedAt).toLocaleDateString("pt-BR")}`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => send(item, { method: "POST" }, "Restaurado.")}>
              <ArchiveRestore aria-hidden />
              Restaurar
            </Button>
            {item.podeApagar && (
              <Button
                variant="destructive-outline"
                disabled={busy}
                aria-expanded={purging === item.id}
                onClick={() => {
                  setPurging(purging === item.id ? null : item.id);
                  setTyped("");
                }}
              >
                <Trash2 aria-hidden />
                Excluir definitivamente
              </Button>
            )}
          </div>

          {purging === item.id && (
            <form
              className="space-y-3 rounded-lg border border-destructive p-3"
              onSubmit={(event) => {
                event.preventDefault();
                send(
                  item,
                  {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ confirmacao: typed }),
                  },
                  "Apagado para sempre."
                );
              }}
            >
              <label className="block space-y-2 text-destructive">
                <span className="block font-semibold">Não há como desfazer. Digite {CONFIRMATION} para confirmar.</span>
                <Input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                />
              </label>
              <Button type="submit" variant="destructive" disabled={busy || typed !== CONFIRMATION}>
                Apagar para sempre
              </Button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
