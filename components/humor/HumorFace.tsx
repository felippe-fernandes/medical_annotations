import { humorOf } from "@/lib/humor";
import { cn } from "@/lib/utils/cn";

/** Rosto e palavra. `hideLabel` deixa a palavra só para o leitor de tela. */
export function HumorFace({
  value,
  className,
  iconClassName,
  hideLabel,
}: {
  value: number | null | undefined;
  className?: string;
  iconClassName?: string;
  hideLabel?: boolean;
}) {
  const humor = humorOf(value);
  if (!humor) return null;
  const Icon = humor.icon;

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <Icon aria-hidden className={cn("size-6 shrink-0", humor.color, iconClassName)} />
      <span className={hideLabel ? "sr-only" : undefined}>{humor.label}</span>
    </span>
  );
}
