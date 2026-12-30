import { Observability } from "@/components/observability/Observability";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AppShell } from "@/components/layout/AppShell";
import { Toaster } from "@/components/ui/toaster";
import { currentTheme } from "@/lib/db/preferences";
import { BAR_COLOR } from "@/lib/theme";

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

export async function generateViewport(): Promise<Viewport> {
  const theme = await currentTheme();
  return {
    width: "device-width",
    initialScale: 1,
    // Sem travar o zoom: quem enxerga pouco precisa ampliar.
    themeColor:
      theme === "system"
        ? [
            { media: "(prefers-color-scheme: light)", color: BAR_COLOR.light },
            { media: "(prefers-color-scheme: dark)", color: BAR_COLOR.dark },
          ]
        : BAR_COLOR[theme],
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = await currentTheme();

  return (
    // No HTML do servidor, para não piscar o tema errado antes de carregar.
    <html lang="pt-BR" data-theme={theme === "system" ? undefined : theme}>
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
