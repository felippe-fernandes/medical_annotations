import { Badge } from "@/components/ui/badge";
import type { Compartilhamento } from "@/lib/access";
import { Users } from "lucide-react";

export function SharedBadge({ shared }: { shared: Compartilhamento }) {
  if (!shared) return null;
  return (
    <Badge tone="primary">
      <Users aria-hidden />
      {shared === "recebido" ? "Compartilhado com você" : "Compartilhado"}
    </Badge>
  );
}
