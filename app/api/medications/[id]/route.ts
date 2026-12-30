import { comAcesso, pode } from "@/lib/db/scope";
import { audited } from "@/lib/db/audit";
import { latestStock } from "@/lib/db/stock";
import { parseTimes } from "@/lib/doses";
import { stockStatus } from "@/lib/stock";
import { track } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// PUT - Update medication (logs changes)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { nome, dosagem, frequencia, observacoes, ativo, motivo } = body;

  const existingMed = await prisma.medication.findUnique({
    where: { id },
    include: { patient: { include: comAcesso(user.id) }, stocks: latestStock },
  });

  if (!existingMed || !pode(user.id, "cuidadora", existingMed.patient) || existingMed.deletedAt || existingMed.patient.deletedAt) {
    return NextResponse.json({ error: "Medicamento não encontrado" }, { status: 404 });
  }

  // Ausente: não mexe no lembrete (é o que "Desativar" manda).
  const reminderTimes = body.reminderTimes === undefined ? undefined : parseTimes(body.reminderTimes);
  if (reminderTimes === null) {
    return NextResponse.json({ error: "Horários do lembrete inválidos" }, { status: 400 });
  }

  const changes: any[] = [];
  const before = existingMed.reminderTimes?.join(", ") ?? "";
  if (reminderTimes && reminderTimes.join(", ") !== before) {
    changes.push({ campo: "horarios", valorAnterior: before, valorNovo: reminderTimes.join(", "), motivo });
  }

  if (nome && nome !== existingMed.nome) {
    changes.push({
      campo: "nome",
      valorAnterior: existingMed.nome,
      valorNovo: nome,
      motivo,
    });
  }

  if (dosagem && dosagem !== existingMed.dosagem) {
    changes.push({
      campo: "dosagem",
      valorAnterior: existingMed.dosagem,
      valorNovo: dosagem,
      motivo,
    });
  }

  if (frequencia && frequencia !== existingMed.frequencia) {
    changes.push({
      campo: "frequencia",
      valorAnterior: existingMed.frequencia,
      valorNovo: frequencia,
      motivo,
    });
  }

  if (observacoes !== undefined && observacoes !== existingMed.observacoes) {
    changes.push({
      campo: "observacoes",
      valorAnterior: existingMed.observacoes || "",
      valorNovo: observacoes,
      motivo,
    });
  }

  if (ativo !== undefined && ativo !== existingMed.ativo) {
    changes.push({
      campo: "ativo",
      valorAnterior: existingMed.ativo.toString(),
      valorNovo: ativo.toString(),
      motivo: motivo || (ativo ? "Reativado" : "Desativado"),
    });
  }

  // Mudou o lembrete: fecha a conta do que resta com os horários que valiam até agora.
  const [stock] = existingMed.stocks;
  const rescheduled = changes.some((change) => change.campo === "horarios" || change.campo === "ativo");
  const soFar = rescheduled ? stockStatus(stock, existingMed.ativo ? existingMed.reminderTimes : []) : null;

  const medication = await audited(user.id, "update", "medication", async (tx) => {
    if (soFar) {
      await tx.medicationStock.create({
        data: {
          medicationId: id,
          quantity: soFar.remaining,
          perDose: stock.perDose,
          alertDays: stock.alertDays,
          tzOffset: stock.tzOffset,
          informed: false,
          authorId: user.id,
        },
      });
    }
    return tx.medication.update({
      where: { id },
      data: {
        ...(nome && { nome }),
        ...(dosagem && { dosagem }),
        ...(frequencia && { frequencia }),
        ...(observacoes !== undefined && { observacoes }),
        ...(ativo !== undefined && { ativo }),
        ...(reminderTimes && { reminderTimes }),
        ...(changes.length > 0 && {
          changes: {
            create: changes.map((change) => ({ ...change, changedById: user.id })),
          },
        }),
      },
      include: {
        changes: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });
  });

  for (const change of changes) {
    track(user.id, "medicamento_alterado", { campo: change.campo });
  }

  return NextResponse.json(medication);
}

// DELETE - Delete medication
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;

  const existingMed = await prisma.medication.findUnique({
    where: { id },
    include: { patient: { include: comAcesso(user.id) } },
  });

  if (!existingMed || !pode(user.id, "admin", existingMed.patient) || existingMed.deletedAt || existingMed.patient.deletedAt) {
    return NextResponse.json({ error: "Medicamento não encontrado" }, { status: 404 });
  }

  // Só marca como excluído: o histórico de alterações continua junto.
  await audited(user.id, "delete", "medication", (tx) =>
    tx.medication.update({ where: { id }, data: { deletedAt: new Date() } })
  );

  return NextResponse.json({ success: true });
}
