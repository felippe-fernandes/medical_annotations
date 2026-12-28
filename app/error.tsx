"use client";

import { reportError } from "@/lib/observability/client";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => reportError(error), [error]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow p-8 max-w-md w-full text-center">
        <p className="text-foreground mb-4">Algo deu errado ao abrir esta tela.</p>
        <button onClick={reset} className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90">
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
