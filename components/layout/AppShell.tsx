"use client";

import { BottomNav } from "@/components/layout/BottomNav";
import { SideNav } from "@/components/layout/SideNav";
import { Tour } from "@/components/tour/Tour";
import { useViewOnly } from "@/lib/hooks/useViewOnly";
import { usePathname } from "next/navigation";

const SIGNED_OUT = ["/login", "/register", "/forgot-password", "/reset-password"];
/* No formulário de anotação a barra de baixo dá lugar aos botões da própria tela. */
const NOTE_FORM = /\/notes\/(new|[^/]+\/edit)$/;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const signedOut = SIGNED_OUT.includes(pathname);
  const viewOnly = useViewOnly(signedOut);
  if (signedOut) return <>{children}</>;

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
