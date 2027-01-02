import { readingSupport } from "@/lib/ai/exam";
import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { authorNames, signature } from "@/lib/db/authors";
import { activePatient, comAcesso, pode } from "@/lib/db/scope";
import { EXTENSIONS, MAX_EXAM_BYTES, parseResults, sniffType, TOO_BIG, WRONG_TYPE } from "@/lib/exams";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { putFile, removeFile, storageReady } from "@/lib/storage/r2";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

const ROTA = "/api/exams";
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const patientId = new URL(request.url).searchParams.get("patientId") ?? "";
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...activePatient(user.id, "parente") },
      select: { id: true, userId: true, ...comAcesso(user.id) },
    });
    if (!patient) return refuse("Paciente não encontrado", 404);

    const exams = await prisma.exam.findMany({
      where: { patientId, deletedAt: null },
      orderBy: [{ day: "desc" }, { createdAt: "desc" }],
    });
    const names = await authorNames(patientId, exams.map((exam) => exam.uploadedById));

    return NextResponse.json({
      enabled: storageReady(),
      podeEnviar: pode(user.id, "cuidadora", patient),
      podeExcluir: pode(user.id, "admin", patient),
      reading: readingSupport(),
      exams: exams.map(({ id, day, kind, contentType, size, uploadedById, results }) => ({
        id,
        day,
        kind,
        contentType,
        size,
        by: signature(user.id, uploadedById, names) ?? "você",
        results: parseResults(results),
      })),
    });
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível carregar os exames", 500);
  }
}

/** Recebe o arquivo, confere o conteúdo, guarda no bucket e só então registra. */
export async function POST(request: Request) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);
    // Antes de ler o corpo: um pedido enorme não chega a ser carregado.
    if (Number(request.headers.get("content-length")) > MAX_EXAM_BYTES + 64 * 1024) return refuse(TOO_BIG, 413);

    const form = await request.formData().catch(() => null);
    const patient = await prisma.patient.findFirst({
      where: { id: String(form?.get("patientId") ?? ""), ...activePatient(user.id, "cuidadora") },
      select: { id: true },
    });
    if (!patient) return refuse("Paciente não encontrado", 404);
    if (!storageReady()) return refuse("O envio de exames ainda não está configurado.", 503);

    const day = String(form!.get("day") ?? "");
    const kind = String(form!.get("kind") ?? "").trim();
    const file = form!.get("file");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return refuse("Confira a data do exame.", 400);
    if (!kind || kind.length > 80) return refuse("Diga que exame é, em até 80 letras.", 400);
    if (!(file instanceof File) || !file.size) return refuse("Escolha o arquivo.", 400);
    if (file.size > MAX_EXAM_BYTES) return refuse(TOO_BIG, 413);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = sniffType(bytes);
    if (!contentType) return refuse(WRONG_TYPE, 415);

    const fileKey = `${patient.id}/${randomUUID()}.${EXTENSIONS[contentType]}`;
    await putFile(fileKey, bytes, contentType);
    try {
      const exam = await audited(user.id, "create", "exam", (tx) =>
        tx.exam.create({
          data: { patientId: patient.id, day, kind, fileKey, contentType, size: bytes.length, uploadedById: user.id },
        })
      );
      return NextResponse.json({ id: exam.id }, { status: 201 });
    } catch (error) {
      // Sem a linha no banco, o arquivo ficaria no bucket sem ninguém para apagar.
      await removeFile(fileKey).catch((cause) => captureError(cause, ROTA));
      throw error;
    }
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível enviar o exame. Tente de novo.", 500);
  }
}
