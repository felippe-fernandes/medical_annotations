import { authorNames } from "@/lib/db/authors";
import {
  instantOf,
  localNow,
  previousDay,
  timesOfDay,
  YESTERDAY_UNTIL,
  yesterdayTimes,
  type Dose,
} from "@/lib/doses";
import { prisma } from "@/lib/prisma";

interface Given {
  id: string;
  givenById: string;
  givenAt: Date;
}

const toGiven = (viewerId: string, names: Map<string, string>, given: Given) => ({
  id: given.id,
  by: given.givenById === viewerId ? null : (names.get(given.givenById) ?? "outra pessoa"),
  at: given.givenAt.toISOString(),
});

/** O que é preciso ler de um remédio para saber como o lembrete estava desde `since`. */
export const scheduleSelect = (since: Date) => ({
  ativo: true,
  reminderTimes: true,
  createdAt: true,
  changes: {
    where: { campo: { in: ["horarios", "ativo"] }, createdAt: { gt: since } },
    select: { campo: true, valorAnterior: true, createdAt: true },
  },
});

/**
 * As doses de cada paciente: as de hoje e, até o meio-dia, as que ficaram pendentes ontem. O estado
 * é do paciente: quem olha só muda o nome que aparece. Quem chama já conferiu o acesso.
 */
export async function dosesOfDay(viewerId: string, patientIds: string[], offset: number): Promise<Map<string, Dose[]>> {
  const now = localNow(offset);
  const yesterday = previousDay(now.day);
  const showYesterday = now.time < YESTERDAY_UNTIL;
  const days = showYesterday ? [yesterday, now.day] : [now.day];

  const medications = await prisma.medication.findMany({
    where: { patientId: { in: patientIds }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      patientId: true,
      nome: true,
      dosagem: true,
      ...scheduleSelect(instantOf(yesterday, "00:00", offset)),
      doses: {
        where: { day: { in: days }, active: true },
        select: { id: true, day: true, time: true, givenById: true, givenAt: true },
      },
    },
  });

  const result = new Map<string, Dose[]>();
  for (const patientId of patientIds) {
    const own = medications.filter((m) => m.patientId === patientId);
    const givers = own.flatMap((m) => m.doses.map((d) => d.givenById)).filter((id) => id !== viewerId);
    const names = givers.length ? await authorNames(patientId, givers) : new Map<string, string>();

    const doses = own.flatMap((m) => {
      const slot = (day: string, time: string): Dose => {
        const given = m.doses.find((d) => d.day === day && d.time === time);
        return {
          medicationId: m.id,
          nome: m.nome,
          dosagem: m.dosagem,
          day,
          yesterday: day !== now.day,
          time,
          given: given ? toGiven(viewerId, names, given) : null,
        };
      };
      const today = timesOfDay(m, m.doses.filter((d) => d.day === now.day).map((d) => d.time));
      // De ontem, só o que estava pendente à meia-noite: sem marcação, ou marcado já hoje.
      const late = !showYesterday
        ? []
        : yesterdayTimes(m, yesterday, offset)
            .map((time) => slot(yesterday, time))
            .filter((dose) => !dose.given || localNow(offset, Date.parse(dose.given.at)).day === now.day);
      return [...late, ...today.map((time) => slot(now.day, time))];
    });
    result.set(patientId, doses.sort((a, b) => `${a.day} ${a.time}`.localeCompare(`${b.day} ${b.time}`)));
  }
  return result;
}

/** A marcação que vale num horário, para avisar quem tentou marcar de novo. */
export async function givenDose(viewerId: string, patientId: string, medicationId: string, day: string, time: string) {
  const given = await prisma.medicationDose.findFirst({
    where: { medicationId, day, time, active: true },
    select: { id: true, givenById: true, givenAt: true },
  });
  if (!given) return null;
  const names = given.givenById === viewerId ? new Map<string, string>() : await authorNames(patientId, [given.givenById]);
  return toGiven(viewerId, names, given);
}
