import { Card } from "@/components/ui/card";
import { Stethoscope } from "lucide-react";

/** Molde das telas de quem ainda não entrou: o que é o app, o título e o formulário. */
export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 p-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Stethoscope aria-hidden className="size-8" />
        </span>
        <p className="text-2xl font-bold">Medical Notes</p>
        <p className="text-base text-muted-foreground">
          Anote o dia de quem você cuida: sono, humor, remédios e o que aconteceu.
        </p>
      </div>
      <Card className="space-y-4 p-5">
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </Card>
    </main>
  );
}
