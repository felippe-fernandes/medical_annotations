import { audited } from "@/lib/db/audit";
import { ownedPatient } from "@/lib/db/scope";
import { captureError, track } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

// GET - List all patients
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const patients = await prisma.patient.findMany({
      where: ownedPatient(user.id),
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { dailyNotes: { where: { deletedAt: null } } }
        }
      }
    });
    return NextResponse.json(patients);
  } catch (error) {
    await captureError(error, "/api/patients");
    return NextResponse.json(
      { error: "Erro ao buscar pacientes" },
      { status: 500 }
    );
  }
}

// POST - Create new patient
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { nome, dataNascimento } = body;

    if (!nome) {
      return NextResponse.json(
        { error: "Nome é obrigatório" },
        { status: 400 }
      );
    }

    const patient = await audited(user.id, "create", "patient", (tx) =>
      tx.patient.create({
        data: {
          userId: user.id,
          nome,
          dataNascimento: dataNascimento ? new Date(dataNascimento) : null,
        },
      })
    );

    track(user.id, "paciente_criado");
    return NextResponse.json(patient, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/patients");
    return NextResponse.json(
      { error: "Erro ao criar paciente" },
      { status: 500 }
    );
  }
}
