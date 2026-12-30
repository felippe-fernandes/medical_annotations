import { getUser } from "@/lib/auth/session";
import { activePatient } from "@/lib/db/scope";
import { medicationSections, medicationText } from "@/lib/medication-export";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/**
 * Monta a lista para exportar. Qualquer nível que vê o paciente exporta, como no PDF. A
 * auditoria guarda quem, quando e de qual paciente; nenhum remédio.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const day = body?.day;
    // O dia é o do aparelho de quem exporta: o servidor roda em UTC.
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      return NextResponse.json({ error: "Data inválida" }, { status: 400 });
    }

    const patient = await prisma.patient.findFirst({
      where: { id, ...activePatient(user.id, "parente") },
      select: {
        nome: true,
        medications: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          select: { nome: true, dosagem: true, frequencia: true, observacoes: true, ativo: true, reminderTimes: true },
        },
      },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    await prisma.auditLog.create({
      data: { userId: user.id, action: "export", entity: "medication_list", entityId: id },
    });

    const sections = medicationSections(patient.medications);
    return NextResponse.json(
      { patient: patient.nome, day, sections, text: medicationText(patient.nome, day, sections) },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    await captureError(error, "/api/patients/[id]/medications-export");
    return NextResponse.json({ error: "Erro ao montar a lista" }, { status: 500 });
  }
}
