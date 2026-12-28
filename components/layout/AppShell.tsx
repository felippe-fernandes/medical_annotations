"use client";

import { BottomNav } from "@/components/layout/BottomNav";
import { SideNav } from "@/components/layout/SideNav";
import { Tour } from "@/components/tour/Tour";
import { usePathname } from "next/navigation";

const SIGNED_OUT = ["/login", "/register", "/forgot-password", "/reset-password"];
/* No formulário de anotação a barra de baixo dá lugar aos botões da própria tela. */
const NOTE_FORM = /\/notes\/(new|[^/]+\/edit)$/;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (SIGNED_OUT.includes(pathname)) return <>{children}</>;

  const form = NOTE_FORM.test(pathname);
  return (
    <div className="md:pl-60">
      <SideNav />
      <div className={form ? "" : "pb-24 md:pb-0"}>{children}</div>
      {!form && <BottomNav />}
      <Tour />
    </div>
  );
}
