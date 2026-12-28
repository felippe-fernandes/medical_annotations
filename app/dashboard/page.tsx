import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { Logo } from "@/components/layout/Logo";
import { TodayPanel } from "@/components/today/TodayPanel";
import { Page } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";

export default async function DashboardPage() {
  await requireUser();

  return (
    <Page>
      <div className="md:hidden">
        <Logo />
      </div>
      <TodayPanel />
      <DashboardClient />
    </Page>
  );
}
