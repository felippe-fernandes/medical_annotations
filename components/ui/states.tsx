import { Button } from "@/components/ui/button";
import { CircleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-input px-5 py-8 text-center">
      <Icon aria-hidden className="size-9 text-muted-foreground" />
      <p className="text-lg font-semibold">{title}</p>
      {children && <p className="max-w-sm text-base text-muted-foreground">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** Erro sempre diz o que houve e o que fazer. */
export function ErrorState({ title, children, onRetry }: { title: string; children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-destructive bg-destructive-soft p-4">
      <CircleAlert aria-hidden className="size-6 shrink-0 text-destructive" />
      <div className="space-y-2">
        <p className="font-semibold text-destructive">{title}</p>
        <p className="text-base">{children}</p>
        {onRetry && (
          <Button variant="outline" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}
      </div>
    </div>
  );
}
