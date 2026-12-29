import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { dosesOfDay } from "@/lib/db/doses";
import { activePatient } from "@/lib/db/scope";
import { isTime, isToday } from "@/lib/doses";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

/** As doses de hoje de um paciente. */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const day = searchParams.get("day");
    if (!isToday(day)) return NextResponse.json({ error: "Data inválida" }, { status: 400 });

    const patient = await prisma.patient.findFirst({
      where: { id: searchParams.get("patientId") ?? "", ...activePatient(user.id, "parente") },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    return NextResponse.json((await dosesOfDay(user.id, [patient.id], day)).get(patient.id));
  } catch (error) {
    await captureError(error, "/api/doses");
    return NextResponse.json({ error: "Erro ao buscar as doses" }, { status: 500 });
  }
}

/** Marca uma dose como dada. O banco só aceita uma marcação por remédio, dia e horário. */
export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const body = await request.json().catch(() => null);
    const { medicationId, day, time } = body ?? {};
    if (typeof medicationId !== "string" || !isToday(day) || !isTime(time)) {
      return NextResponse.json({ error: "Dose inválida" }, { status: 400 });
    }

    const medication = await prisma.medication.findFirst({
      where: { id: medicationId, deletedAt: null, patient: activePatient(user.id, "cuidadora") },
      select: { patientId: true, ativo: true, reminderTimes: true },
    });
    if (!medication) return NextResponse.json({ error: "Medicamento não encontrado" }, { status: 404 });
    if (!medication.ativo || !medication.reminderTimes.includes(time)) {
      return NextResponse.json({ error: "O lembrete mudou. A tela foi atualizada." }, { status: 409 });
    }

    try {
      await audited(user.id, "create", "dose", (tx) =>
        tx.medicationDose.create({ data: { medicationId, day, time, givenById: user.id } })
      );
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      // Outra pessoa marcou primeiro: conta quem foi e quando, sem gravar de novo.
      const doses = (await dosesOfDay(user.id, [medication.patientId], day)).get(medication.patientId);
      const given = doses?.find((d) => d.medicationId === medicationId && d.time === time)?.given ?? null;
      return NextResponse.json({ error: "Esta dose já foi marcada como dada.", given }, { status: 409 });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/doses");
    return NextResponse.json({ error: "Não foi possível marcar a dose" }, { status: 500 });
  }
}
