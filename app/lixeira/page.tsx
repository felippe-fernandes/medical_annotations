import { DesktopHeader } from "@/components/layout/DesktopHeader";
import { Logo } from "@/components/layout/Logo";
import { TrashList } from "@/components/trash/TrashList";
import { listTrash } from "@/lib/db/trash";
import { createClient } from "@/lib/supabase/server";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function TrashPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const items = await listTrash(user.id);

  return (
    <div className="min-h-screen bg-slate-900">
      <DesktopHeader />
      <div className="max-w-2xl mx-auto p-4 pb-24">
        <div className="mb-4">
          <Logo />
        </div>

        <div className="flex items-center gap-3 mb-6">
          <Link href="/dashboard" className="p-2 hover:bg-slate-700 rounded-lg transition-colors" aria-label="Voltar">
            <ArrowLeft size={24} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Lixeira</h1>
            <p className="text-sm text-slate-500">Nada é apagado sozinho.</p>
          </div>
        </div>

        <TrashList items={items} />
      </div>
    </div>
  );
}
