"use client";

import { BottomNav } from "@/components/layout/BottomNav";
import { SideNav } from "@/components/layout/SideNav";
import { Tour } from "@/components/tour/Tour";
import { useViewOnly } from "@/lib/hooks/useViewOnly";
import { REPORT_PATH } from "@/lib/report-links";
import { usePathname } from "next/navigation";

/* Sem a navegação do app: as telas de conta e o relatório que o médico abre. */
const BARE = ["/login", "/register", "/forgot-password", "/reset-password", REPORT_PATH];
/* No formulário de anotação a barra de baixo dá lugar aos botões da própria tela. */
const NOTE_FORM = /\/notes\/(new|[^/]+\/edit)$/;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = BARE.includes(pathname);
  const viewOnly = useViewOnly(bare);
  if (bare) return <>{children}</>;

  const form = NOTE_FORM.test(pathname);
  return (
    <div className="md:pl-60">
      <SideNav viewOnly={viewOnly} />
      <div className={form ? "" : "pb-24 md:pb-0"}>{children}</div>
      {!form && <BottomNav viewOnly={viewOnly} />}
      <Tour viewOnly={viewOnly} />
    </div>
  );
}
