"use client";

import { cn } from "@/lib/utils/cn";
import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";

export const chipClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-input bg-card px-4 py-1.5 text-base transition-colors hover:bg-muted data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:font-semibold data-[state=on]:text-primary-foreground";

export interface ChipOption {
  value: string;
  label: ReactNode;
}

/** Escolha única em botões grandes: um toque no lugar de abrir uma lista. */
export function Chips({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: ChipOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <ToggleGroup.Root type="single" aria-label={label} value={value} onValueChange={onChange} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => (
        <ToggleGroup.Item key={option.value} value={option.value} className={chipClass}>
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
