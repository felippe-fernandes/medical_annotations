import { TriangleAlert } from "lucide-react";

/** No topo da ficha, para ser lido antes de qualquer remédio. */
export function AllergyAlert({ allergies }: { allergies: string | null }) {
  if (!allergies) return null;
  return (
    <div data-testid="alergias" className="flex gap-3 rounded-xl border-2 border-destructive bg-destructive-soft p-4">
      <TriangleAlert aria-hidden className="size-6 shrink-0 text-destructive" />
      <div className="min-w-0">
        <p className="font-bold text-destructive">Alergias</p>
        <p className="whitespace-pre-wrap break-words text-lg font-semibold">{allergies}</p>
      </div>
    </div>
  );
}
