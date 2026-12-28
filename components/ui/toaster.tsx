"use client";

import { Toaster as Sonner } from "sonner";

/* Embaixo, para não cobrir o título; a altura (globals.css) passa por cima do que já está lá. */
const offset = { bottom: "var(--toast-bottom)" };

export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      offset={offset}
      mobileOffset={{ ...offset, left: "0.75rem", right: "0.75rem" }}
      duration={4000}
      toastOptions={{ style: { fontSize: "1rem", fontFamily: "var(--font-sans)" } }}
      richColors
    />
  );
}
