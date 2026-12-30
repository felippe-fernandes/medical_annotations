/** Leitura dos exames para as telas e o relatório. A chave do arquivo não sai daqui. */
import { parseResults, type ReportExam } from "@/lib/exams";
import { prisma } from "@/lib/prisma";

/** Só os escolhidos, e só os deste paciente que não foram excluídos. */
export async function reportExams(patientId: string, ids: string[]): Promise<ReportExam[]> {
  if (!ids.length) return [];
  const exams = await prisma.exam.findMany({
    where: { id: { in: ids }, patientId, deletedAt: null },
    orderBy: [{ day: "desc" }, { createdAt: "desc" }],
    select: { id: true, day: true, kind: true, contentType: true, results: true },
  });
  return exams.map((exam) => ({ ...exam, results: parseResults(exam.results) ?? [] }));
}
