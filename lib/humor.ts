import { Angry, Frown, Laugh, Meh, Smile, type LucideIcon } from "lucide-react";

export interface Humor {
  value: number;
  label: string;
  icon: LucideIcon;
  /** Cor do desenho. A palavra sempre acompanha: cor sozinha não informa. */
  color: string;
}

export const HUMORES: Humor[] = [
  { value: 1, label: "Muito Ruim", icon: Angry, color: "text-destructive" },
  { value: 2, label: "Ruim", icon: Frown, color: "text-warning" },
  { value: 3, label: "Neutro", icon: Meh, color: "text-muted-foreground" },
  { value: 4, label: "Bom", icon: Smile, color: "text-success" },
  { value: 5, label: "Muito Bom", icon: Laugh, color: "text-success" },
];

export const humorOf = (value: number | null | undefined) => HUMORES.find((h) => h.value === value) ?? null;
