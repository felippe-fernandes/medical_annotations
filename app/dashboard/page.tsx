import { NameForm } from "@/components/account/NameForm";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { Logo } from "@/components/layout/Logo";
import { TodayPanel } from "@/components/today/TodayPanel";
import { Page } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";

export default async function DashboardPage() {
  const user = await requireUser();

  return (
    <Page>
      <div className="md:hidden">
        <Logo />
      </div>
      {/* Contas de antes de o cadastro pedir o nome. */}
      {!user.name && <NameForm name="" title="Como você se chama?" />}
      <TodayPanel />
      <DashboardClient />
    </Page>
  );
}
