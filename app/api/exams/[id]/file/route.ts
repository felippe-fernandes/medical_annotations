import { getUser } from "@/lib/auth/session";
import { activeExam } from "@/lib/db/scope";
import { EXTENSIONS } from "@/lib/exams";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getFile, signedUrl } from "@/lib/storage/r2";
import { NextResponse } from "next/server";

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

/**
 * Abrir manda para um endereço assinado que vence em minutos. Baixar passa pelo servidor, para
 * o arquivo sair com um nome que não diz de quem é.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { id } = await params;
    const exam = await prisma.exam.findFirst({
      where: { id, ...activeExam(user.id, "parente") },
      select: { fileKey: true, contentType: true, day: true },
    });
    if (!exam) return NextResponse.json({ error: "Exame não encontrado" }, { status: 404 });

    if (!new URL(request.url).searchParams.has("baixar")) {
      return NextResponse.redirect(await signedUrl(exam.fileKey), { status: 302, headers });
    }
    const file = await getFile(exam.fileKey);
    return new Response(file.body, {
      headers: {
        ...headers,
        "Content-Type": exam.contentType,
        "Content-Disposition": `attachment; filename="exame-${exam.day}.${EXTENSIONS[exam.contentType]}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    await captureError(error, "/api/exams/[id]/file");
    return NextResponse.json({ error: "Não foi possível abrir o arquivo" }, { status: 500 });
  }
}
