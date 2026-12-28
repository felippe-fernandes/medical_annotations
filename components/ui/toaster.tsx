"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      duration={4000}
      toastOptions={{ style: { fontSize: "1rem", fontFamily: "var(--font-sans)" } }}
      richColors
    />
  );
}
