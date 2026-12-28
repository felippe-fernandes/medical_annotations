"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/lib/hooks/useToday";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";

/**
 * A ação principal do paciente: anotar hoje, ou editar a anotação de hoje se ela já existe.
 * `notes` são as anotações mais recentes, com o dia em AAAA-MM-DD.
 */
export function StartDailyNote({ patientId, notes }: { patientId: string; notes: { id: string; day: string }[] }) {
  const today = useToday();
  if (!today) return <Skeleton className="h-13 w-full" />;

  const note = notes.find((n) => n.day === today);

  return note ? (
    <Button asChild size="lg" block>
      <Link href={`/patients/${patientId}/notes/${note.id}/edit`}>
        <Pencil aria-hidden />
        Editar anotação de hoje
      </Link>
    </Button>
  ) : (
    <Button asChild size="lg" block>
      <Link href={`/patients/${patientId}/notes/new`}>
        <Plus aria-hidden />
        Anotar hoje
      </Link>
    </Button>
  );
}
