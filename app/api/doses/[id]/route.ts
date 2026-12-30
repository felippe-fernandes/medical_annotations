import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Desfaz uma marcação. O registro fica, com quem desfez: o horário volta a aparecer como pendente. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const dose = await prisma.medicationDose.findFirst({
      where: { id, active: true, medication: { deletedAt: null, patient: activePatient(user.id, "cuidadora") } },
      select: { id: true },
    });
    if (!dose) return NextResponse.json({ error: "Marcação não encontrada" }, { status: 404 });

    await audited(user.id, "delete", "dose", (tx) =>
      tx.medicationDose.update({ where: { id }, data: { active: null, undoneById: user.id, undoneAt: new Date() } })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/doses/[id]");
    return NextResponse.json({ error: "Não foi possível desfazer" }, { status: 500 });
  }
}
