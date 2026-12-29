import { parseAppointment } from "@/lib/appointments";
import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const body = await request.json().catch(() => null);
    const patientId = typeof body?.patientId === "string" ? body.patientId : "";
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...activePatient(user.id, "cuidadora") },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    const fields = parseAppointment(body);
    if (typeof fields === "string") return NextResponse.json({ error: fields }, { status: 400 });

    const created = await audited(user.id, "create", "appointment", (tx) =>
      tx.appointment.create({ data: { ...fields, patientId: patient.id, createdById: user.id } })
    );
    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/appointments");
    return NextResponse.json({ error: "Não foi possível salvar a consulta" }, { status: 500 });
  }
}
