"use client";

import { reportError } from "@/lib/observability/client";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => reportError(error), [error]);

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-slate-800 rounded-lg shadow p-8 max-w-md w-full text-center">
        <p className="text-slate-100 mb-4">Algo deu errado ao abrir esta tela.</p>
        <button onClick={reset} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
