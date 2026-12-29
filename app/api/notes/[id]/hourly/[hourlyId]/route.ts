import { comAcesso, pode } from "@/lib/db/scope";
import { audited } from "@/lib/db/audit";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// DELETE - Delete hourly note
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; hourlyId: string }> }
) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { hourlyId } = await params;

    const hourlyNote = await prisma.hourlyNote.findUnique({
      where: { id: hourlyId },
      include: {
        dailyNote: {
          include: {
            patient: { include: comAcesso(user.id) }
          }
        }
      }
    });

    if (!hourlyNote) {
      return NextResponse.json(
        { error: "Registro horário não encontrado" },
        { status: 404 }
      );
    }

    if (!pode(user.id, "cuidadora", hourlyNote.dailyNote.patient)) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 403 }
      );
    }

    if (hourlyNote.deletedAt || hourlyNote.dailyNote.deletedAt || hourlyNote.dailyNote.patient.deletedAt) {
      return NextResponse.json(
        { error: "Registro horário não encontrado" },
        { status: 404 }
      );
    }

    await audited(user.id, "delete", "hourly_note", (tx) =>
      tx.hourlyNote.update({ where: { id: hourlyId }, data: { deletedAt: new Date() } })
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/notes/[id]/hourly/[hourlyId]");
    return NextResponse.json(
      { error: "Erro ao deletar registro horário" },
      { status: 500 }
    );
  }
}
