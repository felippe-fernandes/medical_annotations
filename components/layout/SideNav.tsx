"use client";

import { AnnotateButton } from "@/components/layout/AnnotateButton";
import { Logo } from "@/components/layout/Logo";
import { isCurrent, NAV } from "@/components/layout/nav";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { buttonVariants } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SideNav({ viewOnly = false }: { viewOnly?: boolean }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col gap-4 overflow-y-auto border-r border-border bg-card p-4 md:flex">
      <Logo />
      {!viewOnly && (
        <div data-tour="anotar">
          <AnnotateButton className={buttonVariants({ size: "lg", block: true })}>
            <Plus aria-hidden />
            Anotar
          </AnnotateButton>
        </div>
      )}
      <ul className="space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              data-tour={href}
              aria-current={isCurrent(pathname, href) ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-muted-foreground hover:bg-muted aria-[current=page]:bg-primary-soft aria-[current=page]:font-bold aria-[current=page]:text-primary"
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        <SignOutButton block />
      </div>
    </nav>
  );
}
