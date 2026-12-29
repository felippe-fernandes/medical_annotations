"use client";

import { authClient } from "@/lib/auth/client";
import { forgetUser, getSentry, identify, observabilityEnabled, pageview } from "@/lib/observability/client";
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

  useEffect(() => pageview(path), [path]);

  return null;
}
