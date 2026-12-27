"use client";

import { forgetUser, getSentry, identify, observabilityEnabled, pageview } from "@/lib/observability/client";
import { createClient } from "@/lib/supabase/client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Quem está logado (id opaco) e qual tela está aberta. Sem chaves, não faz nada. */
export function Observability() {
  const path = usePathname();

  useEffect(() => {
    if (!observabilityEnabled()) return;
    void getSentry();
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (session?.user) identify(session.user.id);
      else if (event === "SIGNED_OUT") forgetUser();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => pageview(path), [path]);

  return null;
}
