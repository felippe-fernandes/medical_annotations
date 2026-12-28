import { Stethoscope } from "lucide-react";
import Link from "next/link";

export function Logo() {
  return (
    <Link href="/dashboard" className="flex min-h-11 items-center gap-2.5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Stethoscope aria-hidden className="size-6" />
      </span>
      <span className="flex flex-col">
        <span className="text-lg font-bold leading-tight">Medical Notes</span>
        <span className="text-sm leading-tight text-muted-foreground">Anotações Médicas</span>
      </span>
    </Link>
  );
}
