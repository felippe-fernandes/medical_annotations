import { TrashList } from "@/components/trash/TrashList";
import { Page, PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";
import { listTrash } from "@/lib/db/trash";

export default async function TrashPage() {
  const user = await requireUser();
  const items = await listTrash(user.id);

  return (
    <Page>
      <PageHeader title="Lixeira" subtitle="Nada é apagado sozinho." back={{ href: "/mais", label: "Mais" }} />
      <TrashList items={items} />
    </Page>
  );
}
