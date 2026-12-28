import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DataActions } from "@/components/dashboard/DataActions";
import { Logo } from "@/components/layout/Logo";
import { requireUser } from "@/lib/auth/session";

export default async function DashboardPage() {
  await requireUser();

  return (
    <>
      <div className="max-w-6xl mx-auto p-4">
        {/* Header with Logo */}
        <div className="mb-6">
          <Logo />
          <p className="text-muted-foreground mt-4">Visão geral do sistema de anotações médicas</p>
          <DataActions />
        </div>
      </div>
      <DashboardClient />
    </>
  );
}
