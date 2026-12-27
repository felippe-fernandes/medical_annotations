import { audited } from "@/lib/db/audit";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { parseLocalDate } from "@/lib/dateUtils";
import { validateHumor, validateTags } from "@/lib/utils/security";
import { NextResponse } from "next/server";

// GET - Get note by ID
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const note = await prisma.dailyNote.findUnique({
      where: { id },
      include: {
        patient: true,
        hourlyNotes: {
          where: { deletedAt: null },
          orderBy: { hora: 'asc' }
        },
      },
    });

    if (!note) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    if (note.patient.userId !== user.id) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 403 }
      );
    }

    if (note.deletedAt || note.patient.deletedAt) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json(note);
  } catch (error) {
    await captureError(error, "/api/notes/[id]");
    return NextResponse.json(
      { error: "Erro ao buscar anotação" },
      { status: 500 }
    );
  }
}

// PUT - Update note
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { data, horaDormiu, horaAcordou, humor, detalhesExtras, tags } = body;

    if (tags && Array.isArray(tags)) {
      const validation = validateTags(tags);
      if (!validation.valid) {
        return NextResponse.json(
          { error: validation.error },
          { status: 400 }
        );
      }
    }

    if (humor !== undefined && humor !== null && !validateHumor(humor)) {
      return NextResponse.json(
        { error: "Humor deve ser um número entre 1 e 5" },
        { status: 400 }
      );
    }

    const existingNote = await prisma.dailyNote.findUnique({
      where: { id },
      include: { patient: true }
    });

    if (!existingNote) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    if (existingNote.patient.userId !== user.id) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 403 }
      );
    }

    if (existingNote.deletedAt || existingNote.patient.deletedAt) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    // A data só é regravada quando o dia muda, para que editar o resto da
    // anotação não altere o valor guardado.
    const day = data ? String(data).slice(0, 10) : undefined;
    const dayChanged = day && day !== existingNote.data.toISOString().slice(0, 10);

    // O texto é guardado como foi digitado. A proteção contra XSS é a exibição,
    // onde o React escapa o conteúdo.
    const updateData: any = {
      data: dayChanged ? parseLocalDate(day) : undefined,
      horaDormiu: horaDormiu !== undefined ? horaDormiu : undefined,
      horaAcordou: horaAcordou !== undefined ? horaAcordou : undefined,
      humor: humor !== undefined ? humor : undefined,
      detalhesExtras,
      tags,
    };

    const note = await audited(user.id, "update", "daily_note", (tx) =>
      tx.dailyNote.update({ where: { id }, data: updateData })
    );

    return NextResponse.json(note);
  } catch (error) {
    await captureError(error, "/api/notes/[id]");
    return NextResponse.json(
      { error: "Erro ao atualizar anotação" },
      { status: 500 }
    );
  }
}

// DELETE - Delete note
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const { id } = await params;

    const existingNote = await prisma.dailyNote.findUnique({
      where: { id },
      include: { patient: true }
    });

    if (!existingNote) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    if (existingNote.patient.userId !== user.id) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 403 }
      );
    }

    if (existingNote.deletedAt || existingNote.patient.deletedAt) {
      return NextResponse.json(
        { error: "Anotação não encontrada" },
        { status: 404 }
      );
    }

    await audited(user.id, "delete", "daily_note", (tx) =>
      tx.dailyNote.update({ where: { id }, data: { deletedAt: new Date() } })
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/notes/[id]");
    return NextResponse.json(
      { error: "Erro ao deletar anotação" },
      { status: 500 }
    );
  }
}
