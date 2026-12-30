import { noteDateRange } from "@/lib/dateUtils";
import { authorNames } from "@/lib/db/authors";
import { dosesOfDay } from "@/lib/db/doses";
import { recordSelect, toEntries } from "@/lib/db/records";
import { latestStock } from "@/lib/db/stock";
import { lowStock } from "@/lib/stock";
import { isOffset } from "@/lib/doses";
import { acompanhantes, activePatient, comAcesso, compartilhamento, ehDaPessoa, pode } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

/**
 * O dia de cada paciente: a anotação de hoje, os últimos sete dias e os remédios em uso.
 * O dia vem do aparelho de quem está olhando: o servidor roda em UTC e, à noite no Brasil,
 * já estaria no dia seguinte.
 */
export async function GET(request: Request) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const day = noteDateRange(date, date);
    // Fuso do aparelho, para as doses: sem ele, vale UTC.
    const offset = Number(searchParams.get("offset") ?? 0);
    if (!date || !day?.gte || !isOffset(offset)) {
      return NextResponse.json({ error: "Data inválida" }, { status: 400 });
    }

    const noon = new Date(`${date}T12:00:00.000Z`).getTime();
    const days = Array.from({ length: 7 }, (_, i) => new Date(noon - i * 86_400_000).toISOString().slice(0, 10));
    const week = noteDateRange(days[6], date)!;

    const patients = await prisma.patient.findMany({
      where: activePatient(user.id, "parente"),
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nome: true,
        userId: true,
        quickTypes: true,
        records: {
          where: { deletedAt: null, day: date },
          orderBy: [{ time: "desc" }, { createdAt: "desc" }],
          select: recordSelect,
        },
        ...comAcesso(user.id),
        _count: { select: { members: acompanhantes } },
        dailyNotes: {
          where: { deletedAt: null, data: week },
          orderBy: { data: "desc" },
          select: { id: true, data: true, humor: true, horaAcordou: true, horaDormiu: true },
        },
        appointments: {
          where: { status: "agendada", date: { gte: date } },
          orderBy: [{ date: "asc" }, { time: "asc" }],
          take: 1,
          select: { date: true, time: true, specialty: true, professional: true },
        },
        medications: {
          where: { deletedAt: null, ativo: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            nome: true,
            dosagem: true,
            frequencia: true,
            reminderTimes: true,
            ativo: true,
            stocks: latestStock,
          },
        },
      },
    });

    const doses = await dosesOfDay(user.id, patients.map((p) => p.id), offset);

    const result = await Promise.all(
      patients.map(async ({ dailyNotes, appointments, records, medications, userId, members, _count, ...patient }) => {
        const byDay = new Map(dailyNotes.map(({ data, ...note }) => [data.toISOString().slice(0, 10), note]));
        const access = { userId, members };
        const podeAnotar = pode(user.id, "cuidadora", access);
        const others = records.map((r) => r.authorId).filter((id) => !ehDaPessoa(user.id, { userId: id }));
        const names = others.length ? await authorNames(patient.id, others) : new Map<string, string>();
        return {
          ...patient,
          medications: medications.map(({ id, nome, dosagem, frequencia, reminderTimes }) => ({
            id,
            nome,
            dosagem,
            frequencia,
            reminderTimes,
          })),
          lowStock: lowStock(medications),
          podeAnotar,
          compartilhado: compartilhamento(user.id, { userId, _count }),
          todayNote: byDay.get(date) ?? null,
          nextAppointment: appointments[0] ?? null,
          doses: doses.get(patient.id) ?? [],
          records: toEntries(records, { id: user.id, podeAnotar, admin: pode(user.id, "admin", access) }, names),
          week: days.map((d) => ({ date: d, note: byDay.get(d) ?? null })),
        };
      })
    );

    return NextResponse.json({ patients: result });
  } catch (error) {
    await captureError(error, "/api/today");
    return NextResponse.json({ error: "Erro ao buscar o dia" }, { status: 500 });
  }
}
