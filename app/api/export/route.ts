import { WITHOUT_ACCOUNT } from "@/lib/db/reportLinks";
import { anyPatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { NextResponse } from "next/server";

// GET - Download all data of the authenticated user as JSON, including the trash
export async function GET() {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    await prisma.auditLog.create({
      data: { userId: user.id, action: "export", entity: "account", entityId: user.id },
    });

    const [patients, auditLog] = await Promise.all([
      prisma.patient.findMany({
        where: anyPatient(user.id, "admin"),
        orderBy: { createdAt: "asc" },
        include: {
          dailyNotes: {
            orderBy: { data: "asc" },
            include: {
              hourlyNotes: { orderBy: { hora: "asc" } },
              versions: { orderBy: { replacedAt: "asc" } },
            },
          },
          appointments: {
            orderBy: [{ date: "asc" }, { time: "asc" }],
            include: { events: { orderBy: { createdAt: "asc" } } },
          },
          records: { orderBy: [{ day: "asc" }, { time: "asc" }] },
          // Os dados do exame; os arquivos se baixam na ficha.
          exams: { orderBy: [{ day: "asc" }, { createdAt: "asc" }], omit: { fileKey: true } },
          // Sem o hash do token.
          reportLinks: {
            orderBy: { createdAt: "asc" },
            omit: { tokenHash: true },
          },
          medications: {
            orderBy: { createdAt: "asc" },
            include: {
              changes: { orderBy: { createdAt: "asc" } },
              doses: { orderBy: { givenAt: "asc" } },
              stocks: { orderBy: { at: "asc" } },
            },
          },
        },
      }),
      prisma.auditLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    ]);

    // As aberturas dos links para o médico não têm o id de quem exporta: quem abriu não tem conta.
    const links = patients.flatMap((patient) => patient.reportLinks.map((link) => link.id));
    const opens = links.length
      ? await prisma.auditLog.findMany({
          where: { userId: WITHOUT_ACCOUNT, entity: "report_link", entityId: { in: links } },
          orderBy: { createdAt: "asc" },
        })
      : [];

    const exportedAt = new Date().toISOString();
    const json = JSON.stringify({ version: 1, exportedAt, patients, auditLog: [...auditLog, ...opens] }, null, 2);

    // Em stream para o arquivo não esbarrar no limite de tamanho de resposta da função.
    return new Response(new Blob([json]).stream(), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="medical-notes-${exportedAt.slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    await captureError(error, "/api/export");
    return NextResponse.json({ error: "Erro ao exportar os dados" }, { status: 500 });
  }
}
