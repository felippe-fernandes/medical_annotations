import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { isOffset, localNow } from "@/lib/doses";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { parseRecord } from "@/lib/records";
import { NextResponse } from "next/server";

/** Um registro rápido, com o dia e a hora do aparelho e quem registrou. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const body = await request.json().catch(() => null);
    const patient = await prisma.patient.findFirst({
      where: { id: String(body?.patientId ?? ""), ...activePatient(user.id, "cuidadora") },
      select: { id: true, quickTypes: true },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    if (!isOffset(body.offset)) return NextResponse.json({ error: "Fuso inválido" }, { status: 400 });
    const record = parseRecord(body);
    if (typeof record === "string") return NextResponse.json({ error: record }, { status: 400 });
    if (!patient.quickTypes.includes(record.type)) {
      return NextResponse.json({ error: "Esse registro foi desligado para este paciente." }, { status: 409 });
    }

    const { day, time } = localNow(body.offset);
    const { id } = await audited(user.id, "create", "record", (tx) =>
      tx.quickRecord.create({ data: { ...record, patientId: patient.id, day, time, authorId: user.id } })
    );
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/records");
    return NextResponse.json({ error: "Não foi possível registrar" }, { status: 500 });
  }
}
