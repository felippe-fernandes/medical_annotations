import { cn } from "@/lib/utils/cn";
import type { ComponentProps } from "react";

/** Só para agrupar o que é um objeto de verdade. Nunca um cartão dentro de outro. */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-border bg-card p-4", className)} {...props} />;
}
