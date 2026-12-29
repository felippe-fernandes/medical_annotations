import { getUser } from "@/lib/auth/session";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const row = await prisma.tourProgress.findUnique({ where: { userId: user.id } });
    return NextResponse.json({ seen: Boolean(row) });
  } catch (error) {
    // Sem onde guardar, o tour não abre sozinho: melhor que abrir em todo acesso.
    await captureError(error, "/api/tour");
    return NextResponse.json({ seen: true });
  }
}

export async function POST() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    await prisma.tourProgress.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
    return NextResponse.json({ seen: true });
  } catch (error) {
    await captureError(error, "/api/tour");
    return NextResponse.json({ error: "Não foi possível guardar o tour" }, { status: 500 });
  }
}
