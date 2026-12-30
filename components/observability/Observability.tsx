"use client";

import { authClient } from "@/lib/auth/client";
import { forgetUser, getSentry, identify, observabilityEnabled, pageview } from "@/lib/observability/client";
import { REPORT_PATH } from "@/lib/report-links";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Quem está logado (id opaco) e qual tela está aberta. Sem chaves, não faz nada. */
export function Observability() {
  const path = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id;
  const identified = useRef(false);

  useEffect(() => {
    if (observabilityEnabled()) void getSentry();
  }, []);

  useEffect(() => {
    if (!observabilityEnabled() || isPending) return;
    if (userId) {
      identify(userId);
      identified.current = true;
    } else if (identified.current) {
      forgetUser();
      identified.current = false;
    }
  }, [userId, isPending]);

  // Quem abre o link do médico não é contado.
  useEffect(() => {
    if (path !== REPORT_PATH) pageview(path);
  }, [path]);

  return null;
}
