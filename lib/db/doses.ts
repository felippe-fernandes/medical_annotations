import { authorNames } from "@/lib/db/authors";
import { timesOfDay, type Dose } from "@/lib/doses";
import { prisma } from "@/lib/prisma";

/**
 * As doses do dia de cada paciente, em ordem de horário. O estado é do paciente: quem olha só muda
 * o nome que aparece. Quem chama já conferiu o acesso aos pacientes.
 */
export async function dosesOfDay(viewerId: string, patientIds: string[], day: string): Promise<Map<string, Dose[]>> {
  const medications = await prisma.medication.findMany({
    where: { patientId: { in: patientIds }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      patientId: true,
      nome: true,
      dosagem: true,
      ativo: true,
      reminderTimes: true,
      doses: { where: { day, active: true }, select: { id: true, time: true, givenById: true, givenAt: true } },
    },
  });

  const result = new Map<string, Dose[]>();
  for (const patientId of patientIds) {
    const own = medications.filter((m) => m.patientId === patientId);
    const givers = own.flatMap((m) => m.doses.map((d) => d.givenById)).filter((id) => id !== viewerId);
    const names = givers.length ? await authorNames(patientId, givers) : new Map<string, string>();

    const doses = own.flatMap((m) =>
      timesOfDay(m, m.doses.map((d) => d.time)).map((time): Dose => {
        const given = m.doses.find((d) => d.time === time);
        return {
          medicationId: m.id,
          nome: m.nome,
          dosagem: m.dosagem,
          time,
          given: given
            ? {
                id: given.id,
                by: given.givenById === viewerId ? null : (names.get(given.givenById) ?? "outra pessoa"),
                at: given.givenAt.toISOString(),
              }
            : null,
        };
      })
    );
    result.set(patientId, doses.sort((a, b) => a.time.localeCompare(b.time)));
  }
  return result;
}
