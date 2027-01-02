import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activeExam } from "@/lib/db/scope";
import { PURGE_CONFIRMATION } from "@/lib/db/trash";
import { parseResults } from "@/lib/exams";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { removeFile } from "@/lib/storage/r2";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

const ROTA = "/api/exams/[id]";
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Guarda os valores que uma pessoa conferiu. É o único caminho que grava valores. */
export async function PUT(request: Request, { params }: Params) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const { id } = await params;
    const exam = await prisma.exam.findFirst({ where: { id, ...activeExam(user.id, "cuidadora") }, select: { id: true } });
    if (!exam) return refuse("Exame não encontrado", 404);

    const results = parseResults((await request.json().catch(() => null))?.results);
    if (!results) return refuse("Valores inválidos.", 400);

    await audited(user.id, "update", "exam", (tx) =>
      tx.exam.update({
        where: { id },
        data: { results: results.map((result) => ({ ...result })), resultsById: user.id, resultsAt: new Date() },
      })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível salvar os valores", 500);
  }
}

/** Apaga o arquivo de verdade. A linha fica marcada, sem como restaurar. */
export async function DELETE(request: Request, { params }: Params) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const { id } = await params;
    const exam = await prisma.exam.findFirst({ where: { id, ...activeExam(user.id, "admin") }, select: { fileKey: true } });
    if (!exam) return refuse("Exame não encontrado", 404);

    const body = await request.json().catch(() => null);
    if (body?.confirmacao !== PURGE_CONFIRMATION) return refuse(`Digite ${PURGE_CONFIRMATION} para confirmar`, 400);

    // O arquivo primeiro: se o bucket falhar, nada muda e dá para tentar de novo.
    await removeFile(exam.fileKey);
    await audited(user.id, "delete", "exam", (tx) =>
      tx.exam.update({ where: { id }, data: { deletedAt: new Date(), deletedById: user.id } })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível excluir o exame", 500);
  }
}
