import { ownedHourlyNote, ownedNote, ownedPatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { startOfDay, subDays } from "date-fns";
import { NextResponse } from "next/server";

// GET - Get dashboard statistics
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const startDateParam = searchParams.get("startDate");
  const endDateParam = searchParams.get("endDate");

  const endDate = endDateParam ? new Date(endDateParam) : new Date();
  const startDate = startDateParam
    ? new Date(startDateParam)
    : startOfDay(subDays(endDate, 30));

  const totalPatients = await prisma.patient.count({
    where: ownedPatient(user.id),
  });

  const totalNotes = await prisma.dailyNote.count({
    where: ownedNote(user.id),
  });

  const totalHourlyNotes = await prisma.hourlyNote.count({
    where: ownedHourlyNote(user.id),
  });

  const filteredNotes = await prisma.dailyNote.count({
    where: {
      ...ownedNote(user.id),
      data: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const today = startOfDay(new Date());
  const todayNotes = await prisma.dailyNote.count({
    where: {
      ...ownedNote(user.id),
      data: {
        gte: today,
      },
    },
  });

  const sevenDaysAgo = startOfDay(subDays(new Date(), 7));
  const recentNotes = await prisma.dailyNote.count({
    where: {
      ...ownedNote(user.id),
      createdAt: {
        gte: sevenDaysAgo,
      },
    },
  });

  const notesWithHumor = await prisma.dailyNote.findMany({
    where: {
      ...ownedNote(user.id),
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
      ...ownedNote(user.id),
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
      where: { ...ownedPatient(user.id), dailyNotes: { some: inRange } },
      include: { _count: { select: { dailyNotes: { where: inRange } } } },
    }),
    prisma.dailyNote.groupBy({
      by: ["patientId"],
      where: ownedNote(user.id),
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
