"use client";

import { Button } from "@/components/ui/button";
import { stepsFor, TOUR_VERSION } from "@/lib/tour";
import { Dialog } from "radix-ui";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export const TOUR_EVENT = "tour:start";

/** O mesmo alvo existe na barra do celular e na lateral do computador: vale o que está visível. */
const visibleTarget = (key: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`)].find((el) => el.getClientRects().length > 0);

/** Sem internet, fica sem resposta: o app segue normal. */
const progress = (): Promise<{ version?: unknown; owner?: unknown } | null> =>
  fetch("/api/tour")
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);

export function Tour({ viewOnly = false }: { viewOnly?: boolean }) {
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);
  // 0 mostra o tour inteiro; acima disso, só o que entrou depois da versão vista.
  const [seen, setSeen] = useState(0);
  const [owner, setOwner] = useState(false);
  const STEPS = stepsFor(viewOnly, seen, undefined, owner);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // Na primeira vez, ou quando há novidade, abre sozinho no Início.
  useEffect(() => {
    if (pathname !== "/dashboard") return;
    let cancelled = false;
    progress().then((data) => {
      if (cancelled || typeof data?.version !== "number" || data.version >= TOUR_VERSION) return;
      setOwner(data.owner === true);
      setSeen(data.version);
      setStep(0);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    // Pedido pela pessoa: o tour inteiro.
    const restart = () => {
      setSeen(0);
      setStep(0);
      // Quem abre o app fora do Início ainda não perguntou se é o dono.
      progress().then((data) => setOwner(data?.owner === true));
    };
    window.addEventListener(TOUR_EVENT, restart);
    return () => window.removeEventListener(TOUR_EVENT, restart);
  }, []);

  useEffect(() => {
    const key = step === null ? null : (stepsFor(viewOnly, seen, undefined, owner)[step]?.target ?? null);
    const measure = () => {
      const target = key ? visibleTarget(key) : undefined;
      target?.scrollIntoView?.({ block: "nearest" });
      setRect(target?.getBoundingClientRect() ?? null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step, seen, viewOnly, owner]);

  if (step === null || STEPS.length === 0) return null;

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
            className="pointer-events-none fixed z-50 rounded-xl border-2 border-primary shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)] transition-all"
            style={{ top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8 }}
          />
        )}
        {/* Acima do destaque: o portal o monta depois do cartão, e a sombra dele o escureceria. */}
        <Dialog.Content
          onInteractOutside={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") move(1);
            if (event.key === "ArrowLeft") move(-1);
          }}
          className={`fixed inset-x-3 z-[51] mx-auto max-h-[60dvh] max-w-md space-y-3 overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-xl md:left-64 ${onTop ? "top-3" : "bottom-3"}`}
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
