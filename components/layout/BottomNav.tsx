"use client";

import { AnnotateButton } from "@/components/layout/AnnotateButton";
import { isCurrent, NAV } from "@/components/layout/nav";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/* Cresce com a fonte do sistema até onde cabe em uma linha, e nunca fica abaixo de 14px. */
const LABEL = "text-[length:max(14px,min(0.875rem,4vw))] leading-tight";

export function BottomNav({ viewOnly = false }: { viewOnly?: boolean }) {
  const pathname = usePathname();

  const item = ({ href, short, icon: Icon }: (typeof NAV)[number]) => (
    <li key={href} className="min-w-0">
      <Link
        href={href}
        data-tour={href}
        aria-current={isCurrent(pathname, href) ? "page" : undefined}
        className="flex min-h-16 flex-col items-center justify-center gap-1 text-muted-foreground aria-[current=page]:font-bold aria-[current=page]:text-primary"
      >
        <Icon aria-hidden className="size-6" />
        <span className={LABEL}>{short}</span>
      </Link>
    </li>
  );

  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card md:hidden">
      <ul className={`mx-auto grid max-w-lg items-end ${viewOnly ? "grid-cols-4" : "grid-cols-5"}`}>
        {NAV.slice(0, 2).map(item)}
        {!viewOnly && (
          <li data-tour="anotar" className="-mt-6 flex justify-center pt-6">
            <AnnotateButton className="flex min-h-16 flex-col items-center justify-end gap-1 pb-1 font-bold text-primary disabled:opacity-60">
              <span className="-mt-6 flex size-14 items-center justify-center rounded-full border-4 border-card bg-primary text-primary-foreground shadow-md">
                <Plus aria-hidden className="size-7" />
              </span>
              <span className={LABEL}>Anotar</span>
            </AnnotateButton>
          </li>
        )}
        {NAV.slice(2).map(item)}
      </ul>
    </nav>
  );
}
