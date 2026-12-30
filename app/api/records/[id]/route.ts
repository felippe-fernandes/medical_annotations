import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient, ehDaPessoa } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Apaga um registro feito por engano. A linha fica no banco, marcada como apagada. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const record = await prisma.quickRecord.findFirst({
      where: { id, deletedAt: null, patient: activePatient(user.id, "cuidadora") },
      select: { patientId: true, authorId: true },
    });
    // Cada pessoa apaga o que registrou; o de outra, só o administrador.
    const allowed =
      record &&
      (ehDaPessoa(user.id, { userId: record.authorId }) ||
        (await prisma.patient.findFirst({
          where: { id: record.patientId, ...activePatient(user.id, "admin") },
          select: { id: true },
        })));
    if (!allowed) return NextResponse.json({ error: "Registro não encontrado" }, { status: 404 });

    await audited(user.id, "delete", "record", (tx) =>
      tx.quickRecord.update({ where: { id }, data: { deletedAt: new Date(), deletedById: user.id } })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/records/[id]");
    return NextResponse.json({ error: "Não foi possível apagar" }, { status: 500 });
  }
}
