"use client";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";
import { clearDrafts } from "@/lib/noteDraft";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export function SignOutButton({ block }: { block?: boolean }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const signOut = async () => {
    setLeaving(true);
    try {
      await authClient.signOut();
      clearDrafts();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Não deu para sair. Confira a internet e tente de novo.");
      setLeaving(false);
    }
  };

  return (
    <Button variant="outline" block={block} disabled={leaving} onClick={signOut}>
      <LogOut aria-hidden />
      {leaving ? "Saindo..." : "Sair"}
    </Button>
  );
}
