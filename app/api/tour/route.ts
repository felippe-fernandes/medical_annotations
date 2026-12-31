import { isPlatformOwner } from "@/lib/admin/owner";
import { getUser } from "@/lib/auth/session";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { TOUR_VERSION } from "@/lib/tour";
import { NextResponse } from "next/server";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  // O tour do dono tem um passo a mais; quem decide é o servidor.
  const owner = isPlatformOwner(user) ? { owner: true } : {};
  try {
    const row = await prisma.tourProgress.findUnique({ where: { userId: user.id } });
    return NextResponse.json({ version: row?.version ?? 0, ...owner });
  } catch (error) {
    // Sem onde guardar, o tour não abre sozinho: melhor que abrir em todo acesso.
    await captureError(error, "/api/tour");
    return NextResponse.json({ version: TOUR_VERSION });
  }
}

export async function POST() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const version = TOUR_VERSION;
    await prisma.tourProgress.upsert({ where: { userId: user.id }, create: { userId: user.id, version }, update: { version } });
    return NextResponse.json({ version });
  } catch (error) {
    await captureError(error, "/api/tour");
    return NextResponse.json({ error: "Não foi possível guardar o tour" }, { status: 500 });
  }
}
