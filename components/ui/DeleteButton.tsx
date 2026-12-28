"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";

interface DeleteButtonProps {
  itemType: "patient" | "note";
  itemId: string;
  itemName: string;
  redirectTo: string;
}

export function DeleteButton({ itemType, itemId, itemName, redirectTo }: DeleteButtonProps) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    const confirmMessage =
      itemType === "patient"
        ? `Excluir o paciente "${itemName}"? Ele vai para a lixeira, com as anotações e medicamentos, e pode ser restaurado.`
        : `Excluir esta anotação? Ela vai para a lixeira e pode ser restaurada.`;

    if (!confirm(confirmMessage)) return;

    setIsDeleting(true);
    try {
      const url = itemType === "patient" ? `/api/patients/${itemId}` : `/api/notes/${itemId}`;

      const response = await fetch(url, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Erro ao deletar");

      router.push(redirectTo);
      router.refresh();
    } catch (error) {
      console.error(error);
      alert("Erro ao deletar");
      setIsDeleting(false);
    }
  };

  return (
    <button
      onClick={handleDelete}
      disabled={isDeleting}
      className="p-2 text-destructive hover:bg-destructive-soft rounded-lg transition-colors disabled:opacity-50"
      title={`Excluir ${itemType === "patient" ? "paciente" : "anotação"}`}
    >
      <Trash2 size={20} />
    </button>
  );
}
