import { readExam, readingModel, readingSupport, Unreadable } from "@/lib/ai/exam";
import { getUser } from "@/lib/auth/session";
import { activeExam } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getFile } from "@/lib/storage/r2";
import { NextResponse } from "next/server";

export const maxDuration = 60;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** A IA propõe; esta rota não grava nada. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  let model: string | undefined;
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const { id } = await params;
    const exam = await prisma.exam.findFirst({
      where: { id, ...activeExam(user.id, "cuidadora") },
      select: { fileKey: true, contentType: true },
    });
    if (!exam) return refuse("Exame não encontrado", 404);

    const support = readingSupport();
    if (!(exam.contentType === "application/pdf" ? support.pdf : support.photo)) {
      return refuse("A leitura por IA não está ligada para este tipo de arquivo.", 503);
    }

    model = readingModel(exam.contentType);
    const bytes = new Uint8Array(await (await getFile(exam.fileKey)).arrayBuffer());
    return NextResponse.json(await readExam(bytes, exam.contentType));
  } catch (error) {
    if (error instanceof Unreadable) return refuse(error.message, 422);
    await captureError(error, "/api/exams/[id]/read", model ? { modelo_ia: model } : {});
    const busy = (error as { status?: number }).status === 429;
    return refuse(
      busy
        ? "O serviço de IA atingiu o limite de uso. Espere um minuto e tente de novo."
        : "Não deu para ler o exame agora. Dá para digitar os valores à mão.",
      busy ? 429 : 502
    );
  }
}
