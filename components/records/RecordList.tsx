"use client";

import { RECORD_ICONS } from "@/components/records/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { recordLine, type RecordEntry } from "@/lib/records";
import { cn } from "@/lib/utils/cn";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const OFFLINE = "Não foi possível apagar. Confira a internet e tente de novo.";

/** Os registros de um dia: hora, o que foi e quem registrou. */
export function RecordList({ records, onChanged }: { records: RecordEntry[]; onChanged?: () => unknown }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<RecordEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/records/${removing!.id}`, { method: "DELETE" });
      if (!response.ok) toast.error((await response.json().catch(() => null))?.error ?? OFFLINE);
      else toast.success("Registro apagado.");
      await (onChanged ?? router.refresh)();
    } catch {
      toast.error(OFFLINE);
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  };

  return (
    <>
      <ul className="divide-y divide-border">
        {records.map((record) => {
          const Icon = RECORD_ICONS[record.type];
          return (
            <li key={record.id} data-testid="registro" className="flex items-start gap-3 py-2">
              <Icon
                aria-hidden
                className={cn("mt-1 size-5 shrink-0 text-muted-foreground", record.type === "intercorrencia" && "text-warning")}
              />
              <span className="font-bold tabular-nums">{record.time}</span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                {recordLine(record)}
                {record.by && <span className="block text-sm text-muted-foreground">{record.by}</span>}
              </span>
              {record.podeApagar && (
                <Button variant="ghost" size="sm" onClick={() => setRemoving(record)}>
                  <Trash2 aria-hidden />
                  <span className="sr-only">
                    Apagar {recordLine(record)}, {record.time}
                  </span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Apagar este registro?"
        confirmLabel="Sim, apagar"
        onConfirm={remove}
        busy={busy}
      >
        {removing && `${removing.time}, ${recordLine(removing)}`}. Apague só se foi registrado por engano.
      </ConfirmDialog>
    </>
  );
}
