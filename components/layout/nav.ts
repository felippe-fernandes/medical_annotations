import { House, Menu, Pill, Users } from "lucide-react";

export const NAV = [
  { href: "/dashboard", label: "Início", short: "Início", icon: House },
  { href: "/patients", label: "Pacientes", short: "Pacientes", icon: Users },
  // "Medicamentos" não cabe legível numa barra de cinco itens em tela de 360px.
  { href: "/medications", label: "Medicamentos", short: "Remédios", icon: Pill },
  { href: "/mais", label: "Mais", short: "Mais", icon: Menu },
];

export const isCurrent = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`) || (href === "/mais" && (pathname === "/lixeira" || pathname === "/ajuda"));
