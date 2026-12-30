import { comAcesso, pode } from "@/lib/db/scope";
import { audited } from "@/lib/db/audit";
import { parseTimes } from "@/lib/doses";
import { track } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// GET - List all medications for a patient
export async function GET(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const patientId = searchParams.get("patientId");

  if (!patientId) {
    return NextResponse.json(
      { error: "patientId é obrigatório" },
      { status: 400 }
    );
  }

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: comAcesso(user.id),
  });

  if (!patient || !pode(user.id, "parente", patient) || patient.deletedAt) {
    return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });
  }

  const medications = await prisma.medication.findMany({
    where: { patientId, deletedAt: null },
    include: {
      changes: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
    orderBy: [
      { ativo: "desc" },
      { createdAt: "desc" },
    ],
  });

  return NextResponse.json(medications);
}

// POST - Create new medication
export async function POST(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json();
  const { patientId, nome, dosagem, frequencia, observacoes } = body;

  if (!patientId || !nome || !dosagem || !frequencia) {
    return NextResponse.json(
      { error: "patientId, nome, dosagem e frequencia são obrigatórios" },
      { status: 400 }
    );
  }

  const reminderTimes = parseTimes(body.reminderTimes ?? []);
  if (!reminderTimes) {
    return NextResponse.json({ error: "Horários do lembrete inválidos" }, { status: 400 });
  }

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: comAcesso(user.id),
  });

  if (!patient || !pode(user.id, "cuidadora", patient) || patient.deletedAt) {
    return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });
  }

  const medication = await audited(user.id, "create", "medication", (tx) =>
    tx.medication.create({
      data: {
        patientId,
        nome,
        dosagem,
        frequencia,
        observacoes,
        reminderTimes,
        changes: {
          create: {
            campo: "criacao",
            valorNovo: `${nome} - ${dosagem} - ${frequencia}`,
            motivo: "Medicamento adicionado",
            changedById: user.id,
          },
        },
      },
      include: {
        changes: true,
      },
    })
  );

  track(user.id, "medicamento_criado");
  return NextResponse.json(medication, { status: 201 });
}
