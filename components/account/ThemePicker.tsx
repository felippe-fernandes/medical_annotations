"use client";

import { Chips } from "@/components/ui/chips";
import { applyTheme, isTheme, type Theme } from "@/lib/theme";
import { fetchWithAuth } from "@/lib/utils/api";
import { Moon, Smartphone, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const OPTIONS = [
  { value: "system", label: <><Smartphone aria-hidden className="size-5" />Do aparelho</> },
  { value: "light", label: <><Sun aria-hidden className="size-5" />Claro</> },
  { value: "dark", label: <><Moon aria-hidden className="size-5" />Escuro</> },
];

export function ThemePicker({ initial }: { initial: Theme }) {
  const router = useRouter();
  const [theme, setTheme] = useState(initial);

  const choose = async (value: string) => {
    // Tocar de novo na escolha atual manda vazio: nada muda.
    if (!isTheme(value)) return;
    const previous = theme;
    setTheme(value);
    applyTheme(value);
    try {
      const response = await fetchWithAuth("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: value }),
      });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setTheme(previous);
      applyTheme(previous);
      toast.error("Não deu para guardar a aparência. Tente de novo.");
    }
  };

  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold">Aparência</h2>
      <Chips label="Aparência" options={OPTIONS} value={theme} onChange={choose} />
      <p className="text-sm text-muted-foreground">
        Fica guardada na sua conta. O PDF continua claro, para imprimir.
      </p>
    </section>
  );
}
