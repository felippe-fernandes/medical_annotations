import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { isOffset } from "@/lib/doses";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { parseStock } from "@/lib/stock";
import { NextResponse } from "next/server";

/** Informa quantos há agora. Cada vez é uma linha nova: o que foi informado antes fica guardado. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const medication = await prisma.medication.findFirst({
      where: { id, deletedAt: null, patient: activePatient(user.id, "cuidadora") },
      select: { id: true },
    });
    if (!medication) return NextResponse.json({ error: "Medicamento não encontrado" }, { status: 404 });

    const body = await request.json().catch(() => null);
    if (!isOffset(body?.tzOffset)) return NextResponse.json({ error: "Fuso inválido" }, { status: 400 });
    const stock = parseStock(body);
    if (typeof stock === "string") return NextResponse.json({ error: stock }, { status: 400 });

    await audited(user.id, "create", "stock", (tx) =>
      tx.medicationStock.create({
        data: { ...stock, medicationId: id, tzOffset: body.tzOffset, authorId: user.id },
      })
    );
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/medications/[id]/stock");
    return NextResponse.json({ error: "Não foi possível salvar a quantidade" }, { status: 500 });
  }
}
