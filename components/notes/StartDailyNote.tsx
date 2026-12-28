"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

interface StartDailyNoteProps {
  patientId: string;
}

export function StartDailyNote({ patientId }: StartDailyNoteProps) {
  const router = useRouter();

  const handleStart = () => {
    router.push(`/patients/${patientId}/notes/new`);
  };

  return (
    <button
      onClick={handleStart}
      className="flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground px-4 py-3 rounded-lg hover:bg-primary/90 transition-colors"
    >
      <Plus size={20} />
      <span>Iniciar Anotação</span>
    </button>
  );
}
