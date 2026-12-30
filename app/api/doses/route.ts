import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { dosesOfDay, givenDose, scheduleSelect } from "@/lib/db/doses";
import { activePatient } from "@/lib/db/scope";
import {
  instantOf,
  isOffset,
  isTime,
  localNow,
  previousDay,
  YESTERDAY_UNTIL,
  yesterdayTimes,
} from "@/lib/doses";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

/** As doses de um paciente: as de hoje e, até o meio-dia, as pendentes de ontem. */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const offset = Number(searchParams.get("offset") ?? NaN);
    if (!isOffset(offset)) return NextResponse.json({ error: "Fuso inválido" }, { status: 400 });

    const patient = await prisma.patient.findFirst({
      where: { id: searchParams.get("patientId") ?? "", ...activePatient(user.id, "parente") },
      select: { id: true },
    });
    if (!patient) return NextResponse.json({ error: "Paciente não encontrado" }, { status: 404 });

    return NextResponse.json((await dosesOfDay(user.id, [patient.id], offset)).get(patient.id));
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
    const { medicationId, day, time, offset } = body ?? {};
    if (typeof medicationId !== "string" || typeof day !== "string" || !isTime(time) || !isOffset(offset)) {
      return NextResponse.json({ error: "Dose inválida" }, { status: 400 });
    }

    const now = localNow(offset);
    const yesterday = previousDay(now.day);
    const medication = await prisma.medication.findFirst({
      where: { id: medicationId, deletedAt: null, patient: activePatient(user.id, "cuidadora") },
      select: { patientId: true, ...scheduleSelect(instantOf(yesterday, "00:00", offset)) },
    });
    if (!medication) return NextResponse.json({ error: "Medicamento não encontrado" }, { status: 404 });

    const scheduled =
      day === now.day
        ? medication.ativo && medication.reminderTimes.includes(time)
        : day === yesterday && now.time < YESTERDAY_UNTIL && yesterdayTimes(medication, yesterday, offset).includes(time);
    if (!scheduled) {
      return NextResponse.json({ error: "Essa dose não pode mais ser marcada. A tela foi atualizada." }, { status: 409 });
    }

    try {
      await audited(user.id, "create", "dose", (tx) =>
        tx.medicationDose.create({ data: { medicationId, day, time, givenById: user.id } })
      );
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      // Outra pessoa marcou primeiro: conta quem foi e quando, sem gravar de novo.
      const given = await givenDose(user.id, medication.patientId, medicationId, day, time);
      return NextResponse.json({ error: "Esta dose já foi marcada como dada.", given }, { status: 409 });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/doses");
    return NextResponse.json({ error: "Não foi possível marcar a dose" }, { status: 500 });
  }
}
