import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { parseHealth } from "@/lib/health";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Alergias, condições, médico e contato. Rota própria para não tocar no nome nem no nascimento. */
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

    const info = parseHealth(await request.json().catch(() => null));
    if (typeof info === "string") return NextResponse.json({ error: info }, { status: 400 });

    await audited(user.id, "update", "patient", (tx) => tx.patient.update({ where: { id }, data: info }));
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/patients/[id]/health");
    return NextResponse.json({ error: "Não foi possível salvar" }, { status: 500 });
  }
}
