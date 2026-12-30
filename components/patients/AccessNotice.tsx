import { nivelNaTela } from "@/lib/access";
import type { Nivel } from "@/lib/db/scope";
import { Eye, PencilLine, ShieldCheck } from "lucide-react";

const ICONS = { parente: Eye, cuidadora: PencilLine, admin: ShieldCheck };

/** O nível de quem está vendo, sempre à vista na ficha. */
export function AccessNotice({ nivel }: { nivel: Nivel }) {
  const { label, explica } = nivelNaTela(nivel);
  const Icon = ICONS[nivel];
  return (
    <div data-testid="seu-acesso" className="flex gap-3 rounded-xl border border-border bg-muted p-3">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p className="min-w-0">
        <strong>Seu acesso: {label}.</strong> {explica}
        {nivel !== "admin" && <span className="block text-muted-foreground">Só um Administrador convida outras pessoas.</span>}
      </p>
    </div>
  );
}
