import { comAcesso, pode } from "@/lib/db/scope";
import { audited } from "@/lib/db/audit";
import { captureError, track } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// POST - Create new hourly note
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { hora, descricao } = body;

    if (!hora || !descricao) {
      return NextResponse.json(
        { error: "Hora e descrição são obrigatórios" },
        { status: 400 }
      );
    }

    const dailyNote = await prisma.dailyNote.findUnique({
      where: { id },
      include: { patient: { include: comAcesso(user.id) } }
    });

    if (!dailyNote) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    if (!pode(user.id, "cuidadora", dailyNote.patient)) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 403 }
      );
    }

    if (dailyNote.deletedAt || dailyNote.patient.deletedAt) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    const hourlyNote = await audited(user.id, "create", "hourly_note", (tx) =>
      tx.hourlyNote.create({
        data: {
          dailyNoteId: id,
          hora,
          descricao,
          createdById: user.id,
        },
      })
    );

    track(user.id, "nota_horaria_criada");
    return NextResponse.json(hourlyNote, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/notes/[id]/hourly");
    return NextResponse.json(
      { error: "Erro ao criar registro horário" },
      { status: 500 }
    );
  }
}
