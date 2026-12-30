import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { enabledTypes } from "@/lib/records";
import { NextResponse } from "next/server";

/** Quais registros rápidos aparecem para este paciente. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const patient = await prisma.patient.findFirst({
      where: { id, ...activePatient(user.id, "admin") },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    const types = (await request.json().catch(() => null))?.types;
    if (!Array.isArray(types) || !types.every((key) => typeof key === "string")) {
      return NextResponse.json({ error: "Escolha inválida" }, { status: 400 });
    }
    // Só chaves conhecidas, sem repetir e na ordem da lista.
    const quickTypes = enabledTypes(types).map((type) => type.key);
    await audited(user.id, "update", "patient", (tx) => tx.patient.update({ where: { id }, data: { quickTypes } }));
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/patients/[id]/quick-types");
    return NextResponse.json({ error: "Não foi possível salvar" }, { status: 500 });
  }
}
