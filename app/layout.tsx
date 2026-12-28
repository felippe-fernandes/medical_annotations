import { Observability } from "@/components/observability/Observability";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "react-datepicker/dist/react-datepicker.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AppShell } from "@/components/layout/AppShell";
import { Toaster } from "@/components/ui/toaster";

// Endereço oficial do app. Sem a variável, não há canonical e nada muda.
const appUrl = process.env.NEXT_PUBLIC_APP_URL;

export const metadata: Metadata = {
  ...(appUrl && { metadataBase: new URL(appUrl), alternates: { canonical: "./" } }),
  title: "Anotações Médicas",
  description: "Sistema de anotações médicas para acompanhamento de pacientes",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Medical Notes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Sem travar o zoom: quem enxerga pouco precisa ampliar.
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <Observability />
        <QueryProvider>
          <AppShell>{children}</AppShell>
          <Toaster />
        </QueryProvider>
      </body>
    </html>
  );
}
