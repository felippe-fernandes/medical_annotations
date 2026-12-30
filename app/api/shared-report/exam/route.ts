/** O arquivo de um exame que entrou no link. Mesma regra do relatório: o token vem no corpo. */
import { openLink, WITHOUT_ACCOUNT } from "@/lib/db/reportLinks";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { signedUrl } from "@/lib/storage/r2";
import { NextResponse } from "next/server";

const headers = { "Cache-Control": "no-store" };
const gone = () => NextResponse.json({ error: "Este link não vale mais." }, { status: 404, headers });

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const opened = await openLink(body?.token);
    const examId = body?.examId;
    // Só o que quem criou o link escolheu.
    if (!opened || typeof examId !== "string" || !opened.link.examIds.includes(examId)) return gone();

    const exam = await prisma.exam.findFirst({
      where: { id: examId, patientId: opened.patient.id, deletedAt: null },
      select: { fileKey: true },
    });
    if (!exam) return gone();

    await prisma.auditLog.create({ data: { userId: WITHOUT_ACCOUNT, action: "open", entity: "exam", entityId: examId } });
    return NextResponse.json({ url: await signedUrl(exam.fileKey) }, { headers });
  } catch (error) {
    await captureError(error, "/api/shared-report/exam");
    return NextResponse.json({ error: "Não foi possível abrir agora. Tente de novo." }, { status: 500, headers });
  }
}
