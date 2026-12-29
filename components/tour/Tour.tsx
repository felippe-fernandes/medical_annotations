"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "radix-ui";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export const TOUR_EVENT = "tour:start";

/* Os alvos ficam na navegação, que está em toda tela: o tour não precisa trocar de página. */
const PLACES = [
  { target: "anotar", title: "Anotar o dia", text: "Um toque abre a anotação de hoje. Marque sono, humor e o que aconteceu, e salve." },
  { target: "/dashboard", title: "Início", text: "Mostra quem ainda falta anotar hoje e como foi a semana." },
  { target: "/patients", title: "Pacientes", text: "A ficha de cada pessoa: anotações, calendário, PDF e resumo para o médico." },
  { target: "/medications", title: "Remédios", text: "O que está em uso, as doses e o histórico de cada mudança." },
  { target: "/mais", title: "Mais", text: "Lixeira, cópia dos seus dados, ajuda e este tour de novo." },
];
/** Quem só vê não tem o botão de anotar, então o tour não fala dele. */
const stepsFor = (viewOnly: boolean) => {
  const places = viewOnly ? PLACES.filter((place) => place.target !== "anotar") : PLACES;
  const intro = viewOnly ? "Veja o dia de quem você acompanha" : "Anote o dia de quem você cuida e leve um resumo para o médico";
  return [
    // A conta sai da lista (mais esta tela), para o texto não desencontrar do "Passo X de Y".
    { target: null, title: "Boas-vindas", text: `${intro}. São ${places.length + 1} passos rápidos.` },
    ...places,
  ];
};

/** O mesmo alvo existe na barra do celular e na lateral do computador: vale o que está visível. */
const visibleTarget = (key: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`)].find((el) => el.getClientRects().length > 0);

export function Tour({ viewOnly = false }: { viewOnly?: boolean }) {
  const STEPS = stepsFor(viewOnly);
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Primeira vez: abre sozinho no Início.
  useEffect(() => {
    if (pathname !== "/dashboard") return;
    let cancelled = false;
    fetch("/api/tour")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled && data?.seen === false) setStep(0);
      })
      .catch(() => {}); // Sem internet, fica sem tour; o app segue normal.
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    const restart = () => setStep(0);
    window.addEventListener(TOUR_EVENT, restart);
    return () => window.removeEventListener(TOUR_EVENT, restart);
  }, []);

  useEffect(() => {
    const key = step === null ? null : (stepsFor(viewOnly)[step]?.target ?? null);
    const measure = () => {
      const target = key ? visibleTarget(key) : undefined;
      target?.scrollIntoView?.({ block: "nearest" });
      setRect(target?.getBoundingClientRect() ?? null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step, viewOnly]);

  if (step === null) return null;

  // A lista pode encurtar no meio do tour, quando chega a resposta de quem só vê.
  const current = Math.min(step, STEPS.length - 1);
  const { title, text } = STEPS[current];
  const last = current === STEPS.length - 1;
  const finish = () => {
    setStep(null);
    // keepalive: a gravação termina mesmo se a pessoa já mudar de tela.
    fetch("/api/tour", { method: "POST", keepalive: true }).catch(() => {});
  };
  const move = (by: number) => setStep(Math.min(Math.max(step + by, 0), STEPS.length - 1));
  // O cartão fica do lado oposto ao alvo, para não o cobrir.
  const onTop = rect !== null && rect.top > window.innerHeight / 2;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && finish()}>
      <Dialog.Portal>
        <Dialog.Overlay className={rect ? "fixed inset-0 z-50" : "fixed inset-0 z-50 bg-black/55"} />
        {rect && (
          <div
            aria-hidden
            className="pointer-events-none fixed z-50 rounded-xl border-2 border-card shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)] transition-all"
            style={{ top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8 }}
          />
        )}
        <Dialog.Content
          onInteractOutside={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") move(1);
            if (event.key === "ArrowLeft") move(-1);
          }}
          className={`fixed inset-x-3 z-50 mx-auto max-h-[60dvh] max-w-md space-y-3 overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-xl md:left-64 ${onTop ? "top-3" : "bottom-3"}`}
        >
          <p className="text-sm font-semibold text-muted-foreground">{`Passo ${current + 1} de ${STEPS.length}`}</p>
          <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
          <Dialog.Description className="text-base">{text}</Dialog.Description>
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={finish}>
              Pular o tour
            </Button>
            <div className="ml-auto flex gap-2">
              {current > 0 && (
                <Button variant="outline" onClick={() => move(-1)}>
                  Anterior
                </Button>
              )}
              <Button onClick={last ? finish : () => move(1)}>{last ? "Concluir" : "Próximo"}</Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
