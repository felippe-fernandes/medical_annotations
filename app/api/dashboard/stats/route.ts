import { noteDateRange } from "@/lib/dateUtils";
import { activeHourlyNote, activeNote, activePatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { startOfDay, subDays } from "date-fns";
import { NextResponse } from "next/server";

// GET - Get dashboard statistics
export async function GET(request: Request) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const startDateParam = searchParams.get("startDate");
  const endDateParam = searchParams.get("endDate");

  // O dia de hoje é o de quem está olhando, não o do servidor.
  const today = searchParams.get("today") || new Date().toISOString().slice(0, 10);
  const end = endDateParam || today;
  // Sem data de início: os últimos 30 dias, contando o último.
  const start =
    startDateParam ||
    subDays(new Date(`${end}T12:00:00.000Z`), 29).toISOString().slice(0, 10);

  const range = noteDateRange(start, end);
  const todayRange = noteDateRange(today, today);
  if (!range?.gte || !range.lte || !todayRange) {
    return NextResponse.json({ error: "Datas inválidas" }, { status: 400 });
  }
  const { gte: startDate, lte: endDate } = range;

  const totalPatients = await prisma.patient.count({
    where: activePatient(user.id, "parente"),
  });

  const totalNotes = await prisma.dailyNote.count({
    where: activeNote(user.id, "parente"),
  });

  const totalHourlyNotes = await prisma.hourlyNote.count({
    where: activeHourlyNote(user.id, "parente"),
  });

  const filteredNotes = await prisma.dailyNote.count({
    where: {
      ...activeNote(user.id, "parente"),
      data: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const todayNotes = await prisma.dailyNote.count({
    where: {
      ...activeNote(user.id, "parente"),
      data: todayRange,
    },
  });

  const sevenDaysAgo = startOfDay(subDays(new Date(), 7));
  const recentNotes = await prisma.dailyNote.count({
    where: {
      ...activeNote(user.id, "parente"),
      createdAt: {
        gte: sevenDaysAgo,
      },
    },
  });

  const notesWithHumor = await prisma.dailyNote.findMany({
    where: {
      ...activeNote(user.id, "parente"),
      data: {
        gte: startDate,
        lte: endDate,
      },
      humor: {
        not: null,
      },
    },
    select: {
      humor: true,
    },
  });

  const avgHumor =
    notesWithHumor.length > 0
      ? (
        notesWithHumor.reduce((sum: number, note: any) => sum + (note.humor || 0), 0) /
        notesWithHumor.length
      ).toFixed(1)
      : null;

  const latestNotes = await prisma.dailyNote.findMany({
    where: {
      ...activeNote(user.id, "parente"),
      data: {
        gte: startDate,
        lte: endDate,
      },
    },
    take: 5,
    orderBy: { data: "desc" },
    include: {
      patient: true,
    },
  });

  const inRange = { deletedAt: null, data: { gte: startDate, lte: endDate } };

  // O orderBy por contagem do Prisma não filtra excluídos, então a ordem é calculada aqui.
  const [patientsInRange, notesPerPatient] = await Promise.all([
    prisma.patient.findMany({
      where: { ...activePatient(user.id, "parente"), dailyNotes: { some: inRange } },
      include: { _count: { select: { dailyNotes: { where: inRange } } } },
    }),
    prisma.dailyNote.groupBy({
      by: ["patientId"],
      where: activeNote(user.id, "parente"),
      _count: { _all: true },
    }),
  ]);
  const totalByPatient = new Map(notesPerPatient.map((group) => [group.patientId, group._count._all]));
  const patientsWithNotes = patientsInRange
    .sort((a, b) => (totalByPatient.get(b.id) ?? 0) - (totalByPatient.get(a.id) ?? 0))
    .slice(0, 5);

  return NextResponse.json({
    totalPatients,
    totalNotes,
    totalHourlyNotes,
    filteredNotes,
    todayNotes,
    recentNotes,
    avgHumor,
    latestNotes,
    patientsWithNotes,
    dateRange: {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
  });
}
