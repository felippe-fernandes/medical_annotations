import { noteDateRange } from "@/lib/dateUtils";
import { ownedPatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

/**
 * Quem já tem anotação no dia. O dia vem do aparelho de quem está olhando: o servidor roda
 * em UTC e, à noite no Brasil, já estaria no dia seguinte.
 */
export async function GET(request: Request) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const date = new URL(request.url).searchParams.get("date");
    const range = noteDateRange(date, date);
    if (!range?.gte) {
      return NextResponse.json({ error: "Data inválida" }, { status: 400 });
    }

    const patients = await prisma.patient.findMany({
      where: ownedPatient(user.id),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nome: true,
        dailyNotes: { where: { deletedAt: null, data: range }, select: { id: true }, take: 1 },
      },
    });

    return NextResponse.json({
      patients: patients.map(({ dailyNotes, ...patient }) => ({ ...patient, todayNoteId: dailyNotes[0]?.id ?? null })),
    });
  } catch (error) {
    await captureError(error, "/api/today");
    return NextResponse.json({ error: "Erro ao buscar o dia" }, { status: 500 });
  }
}
