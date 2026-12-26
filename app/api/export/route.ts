import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

// GET - Download all data of the authenticated user as JSON, including the trash
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    await prisma.auditLog.create({
      data: { userId: user.id, action: "export", entity: "account", entityId: user.id },
    });

    const [patients, auditLog] = await Promise.all([
      prisma.patient.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        include: {
          dailyNotes: {
            orderBy: { data: "asc" },
            include: { hourlyNotes: { orderBy: { hora: "asc" } } },
          },
          medications: {
            orderBy: { createdAt: "asc" },
            include: { changes: { orderBy: { createdAt: "asc" } } },
          },
        },
      }),
      prisma.auditLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    ]);

    const exportedAt = new Date().toISOString();
    const json = JSON.stringify({ version: 1, exportedAt, patients, auditLog }, null, 2);

    // Em stream para o arquivo não esbarrar no limite de tamanho de resposta da função.
    return new Response(new Blob([json]).stream(), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="medical-annotations-${exportedAt.slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    await captureError(error, "/api/export");
    return NextResponse.json({ error: "Erro ao exportar os dados" }, { status: 500 });
  }
}
