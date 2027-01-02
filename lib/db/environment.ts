import { databaseHost, expectedTables, missingFromDatabase } from "@/lib/admin/environment";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

const ROUTE = "/admin/ambiente";

/** Banco deste deploy: servidor, o que falta do schema e totais. Só leitura, sem dado de ninguém. */
export async function databaseReport() {
  const host = databaseHost(process.env.DATABASE_URL);

  let missing: string[] | null = null;
  try {
    const columns = await prisma.$queryRaw<{ table_name: string; column_name: string }[]>`
      SELECT table_name::text, column_name::text FROM information_schema.columns WHERE table_schema = current_schema()`;
    missing = missingFromDatabase(expectedTables(Prisma.dmmf.datamodel.models), columns);
  } catch (error) {
    await captureError(error, ROUTE);
  }

  const count = async (query: () => Promise<number>) => {
    try {
      return await query();
    } catch (error) {
      await captureError(error, ROUTE);
      return null;
    }
  };
  const [users, patients, notes, exams] = await Promise.all([
    count(() => prisma.user.count()),
    count(() => prisma.patient.count({ where: { deletedAt: null } })),
    count(() => prisma.dailyNote.count({ where: { deletedAt: null, patient: { deletedAt: null } } })),
    count(() => prisma.exam.count({ where: { deletedAt: null, patient: { deletedAt: null } } })),
  ]);

  return {
    host,
    missing,
    counts: [
      { label: "Usuários", value: users },
      { label: "Pacientes", value: patients },
      { label: "Anotações", value: notes },
      { label: "Exames", value: exams },
    ],
  };
}
