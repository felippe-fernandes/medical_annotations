"use client";

import { StockDialog, type StockTarget } from "@/components/medications/StockDialog";
import { useMedications } from "@/components/medications/useMedications";
import { Button } from "@/components/ui/button";
import { stockPhrase, type LowStock } from "@/lib/stock";
import { PackageOpen } from "lucide-react";
import { useState } from "react";

/** O aviso de remédio acabando, no Início e na ficha. */
export function LowStockAlert({
  items,
  podeEditar,
  onChanged,
}: {
  items: (LowStock & StockTarget)[];
  podeEditar: boolean;
  onChanged: () => unknown;
}) {
  const [editing, setEditing] = useState<StockTarget | null>(null);
  if (items.length === 0) return null;

  return (
    <div className="space-y-3 rounded-xl border border-warning p-3">
      <p className="flex items-center gap-2 font-bold text-warning">
        <PackageOpen aria-hidden className="size-5 shrink-0" />
        {items.length === 1 ? "Remédio acabando" : "Remédios acabando"}
      </p>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} data-testid="acabando" className="space-y-2">
            <p className="break-words">
              <strong>{item.nome}</strong> {item.dosagem}
              <span className="block">{stockPhrase(item.stock)}</span>
            </p>
            {podeEditar && (
              <Button variant="outline" size="sm" onClick={() => setEditing(item)}>
                Informar quantidade
                <span className="sr-only"> de {item.nome}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
      <StockDialog medication={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
    </div>
  );
}

/** Na ficha: usa a mesma lista da seção de medicamentos, então muda junto com ela. */
export function PatientLowStock({ patientId, podeEditar }: { patientId: string; podeEditar: boolean }) {
  const { data = [], refetch } = useMedications(patientId);
  const items = data.flatMap((med) => (med.stock?.low ? [{ ...med, stock: med.stock }] : []));
  return <LowStockAlert items={items} podeEditar={podeEditar} onChanged={refetch} />;
}
