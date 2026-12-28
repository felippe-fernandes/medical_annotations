"use client";

import type { TrashItem } from "@/lib/db/trash";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Repetido aqui para não levar o Prisma para o navegador; o servidor confere de novo.
const CONFIRMATION = "EXCLUIR";

export function TrashList({ items }: { items: TrashItem[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [purging, setPurging] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  const send = async (item: TrashItem, init: RequestInit) => {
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
      router.refresh();
    } catch {
      setError("Não foi possível concluir");
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return <p className="bg-card rounded-lg p-8 text-center text-muted-foreground">A lixeira está vazia.</p>;
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="bg-destructive-soft text-destructive rounded-lg p-3 text-sm">
          {error}
        </p>
      )}
      {items.map((item) => (
        <div key={item.id} data-testid="trash-item" className="bg-card rounded-lg p-4">
          <h2 className="font-semibold text-foreground">{item.title}</h2>
          <p className="text-sm text-muted-foreground">{item.detail}</p>
          <p className="text-xs text-muted-foreground mt-1">
            Excluído em {new Date(item.deletedAt).toLocaleDateString("pt-BR")}
          </p>

          <div className="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => send(item, { method: "POST" })}
              className="px-3 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              Restaurar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setPurging(purging === item.id ? null : item.id);
                setTyped("");
              }}
              className="px-3 py-2 text-sm rounded-lg text-destructive hover:bg-destructive-soft disabled:opacity-50"
            >
              Excluir definitivamente
            </button>
          </div>

          {purging === item.id && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                send(item, {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ confirmacao: typed }),
                });
              }}
            >
              <label className="block text-sm text-destructive">
                Não há como desfazer. Digite {CONFIRMATION} para confirmar.
                <input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                  className="mt-1 w-full px-3 py-2 border border-input rounded-lg bg-card text-foreground"
                />
              </label>
              <button
                type="submit"
                disabled={busy || typed !== CONFIRMATION}
                className="px-3 py-2 text-sm rounded-lg bg-destructive text-destructive-foreground disabled:opacity-50"
              >
                Apagar para sempre
              </button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
