"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

interface DeleteButtonProps {
  itemType: "patient" | "note";
  itemId: string;
  itemName: string;
  redirectTo: string;
}

export function DeleteButton({ itemType, itemId, itemName, redirectTo }: DeleteButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isPatient = itemType === "patient";

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const url = isPatient ? `/api/patients/${itemId}` : `/api/notes/${itemId}`;
      const response = await fetch(url, { method: "DELETE" });
      if (!response.ok) throw new Error();

      toast.success(isPatient ? "Paciente movido para a lixeira." : "Anotação movida para a lixeira.");
      router.push(redirectTo);
      router.refresh();
    } catch {
      toast.error("Não foi possível excluir. Confira a internet e tente de novo.");
      setOpen(false);
      setIsDeleting(false);
    }
  };

  return (
    <>
      <Button variant="destructive-outline" disabled={isDeleting} onClick={() => setOpen(true)}>
        <Trash2 aria-hidden />
        {isPatient ? "Excluir paciente" : "Excluir anotação"}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={isPatient ? `Excluir o paciente ${itemName}?` : "Excluir esta anotação?"}
        confirmLabel={isDeleting ? "Excluindo..." : "Sim, excluir"}
        onConfirm={handleDelete}
        busy={isDeleting}
      >
        {isPatient
          ? `${itemName} vai para a lixeira, com as anotações e os medicamentos. Dá para restaurar depois.`
          : `A anotação de ${itemName} vai para a lixeira. Dá para restaurar depois.`}
      </ConfirmDialog>
    </>
  );
}
