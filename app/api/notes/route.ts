import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError, track } from "@/lib/observability/server";
import { parseLocalDate } from "@/lib/dateUtils";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// POST - Create new note
export async function POST(request: Request) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { patientId, data, horaDormiu, horaAcordou, humor, detalhesExtras, tags } = body;

    if (!patientId || !data) {
      return NextResponse.json(
        { error: "PatientId e data são obrigatórios" },
        { status: 400 }
      );
    }

    if (tags && Array.isArray(tags)) {
      const invalidTag = tags.find((tag: string) => tag.length > 30);
      if (invalidTag) {
        return NextResponse.json(
          { error: "Cada tag deve ter no máximo 30 caracteres" },
          { status: 400 }
        );
      }
    }

    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...activePatient(user.id, "cuidadora") }
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Paciente não encontrado" },
        { status: 404 }
      );
    }

    const noteDate = parseLocalDate(data);
    const startOfDay = new Date(noteDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(noteDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingNote = await prisma.dailyNote.findFirst({
      where: {
        patientId,
        deletedAt: null,
        data: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    if (existingNote) {
      return NextResponse.json(
        { error: "Já existe uma anotação para este dia. Edite a anotação existente." },
        { status: 400 }
      );
    }

    const note = await audited(user.id, "create", "daily_note", (tx) =>
      tx.dailyNote.create({
        data: {
          patientId,
          data: noteDate,
          horaDormiu: horaDormiu || null,
          horaAcordou: horaAcordou || null,
          humor: humor || null,
          detalhesExtras: detalhesExtras || null,
          tags: tags || [],
          createdById: user.id,
          updatedById: user.id,
        },
      })
    );

    track(user.id, "nota_diaria_criada");
    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/notes");
    return NextResponse.json(
      { error: "Erro ao criar anotação" },
      { status: 500 }
    );
  }
}
