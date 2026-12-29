import { PURGE_CONFIRMATION, TRASH_KINDS, purgeFromTrash, restoreFromTrash, type TrashKind, type TrashResult } from "@/lib/db/trash";
import { captureError } from "@/lib/observability/server";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ entity: string; id: string }> };

const ROTA = "/api/trash/[entity]/[id]";

async function handle(
  params: Params["params"],
  action: (userId: string, kind: TrashKind, id: string) => Promise<TrashResult | "unconfirmed">
) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { entity, id } = await params;
    const kind = TRASH_KINDS.find((k) => k === entity);
    const result = kind ? await action(user.id, kind, id) : "not_found";

    if (result === "unconfirmed") {
      return NextResponse.json({ error: `Digite ${PURGE_CONFIRMATION} para confirmar` }, { status: 400 });
    }
    if (result === "not_found") {
      return NextResponse.json({ error: "Item não encontrado na lixeira" }, { status: 404 });
    }
    if (result === "forbidden") {
      return NextResponse.json({ error: "Só quem criou o paciente pode excluir de vez" }, { status: 403 });
    }
    if (result === "conflict") {
      return NextResponse.json(
        { error: "Já existe uma anotação ativa para este dia. Exclua a outra antes de restaurar." },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, ROTA);
    return NextResponse.json({ error: "Erro ao processar o item" }, { status: 500 });
  }
}

// POST - Restore an item from the trash
export async function POST(request: Request, { params }: Params) {
  return handle(params, restoreFromTrash);
}

// DELETE - Permanently delete an item that is already in the trash
export async function DELETE(request: Request, { params }: Params) {
  const body = await request.json().catch(() => null);
  return handle(params, async (userId, kind, id) =>
    body?.confirmacao === PURGE_CONFIRMATION ? purgeFromTrash(userId, kind, id) : "unconfirmed"
  );
}
