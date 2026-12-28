"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { X } from "lucide-react";
import { Dialog as Primitive } from "radix-ui";
import type { ReactNode } from "react";

/* No celular sobe de baixo, ao alcance do polegar; em telas maiores fica centrado. */
export const sheetClass =
  "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border border-border bg-card shadow-xl data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(32rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl";

export const overlayClass = "fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({
  title,
  description,
  children,
  footer,
  className,
  keepOpen,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Toque fora não fecha: há algo que se perderia. */
  keepOpen?: boolean;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className={overlayClass} />
      <Primitive.Content className={cn(sheetClass, className)} {...(description ? {} : { "aria-describedby": undefined })}
        onInteractOutside={keepOpen ? (event) => event.preventDefault() : undefined}
      >
        <header className="flex items-start gap-3 border-b border-border p-4">
          <div className="flex-1 space-y-1">
            <Primitive.Title className="text-xl font-bold">{title}</Primitive.Title>
            {description && <Primitive.Description className="text-base text-muted-foreground">{description}</Primitive.Description>}
          </div>
          <Primitive.Close asChild>
            <Button variant="ghost" size="sm">
              <X aria-hidden />
              Fechar
            </Button>
          </Primitive.Close>
        </header>
        <div className="overflow-y-auto p-4">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-border p-4">{footer}</footer>}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
