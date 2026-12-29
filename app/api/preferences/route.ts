import { getUser } from "@/lib/auth/session";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { isTheme } from "@/lib/theme";
import { NextResponse } from "next/server";

export async function PUT(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const theme = (await request.json().catch(() => null))?.theme;
  if (!isTheme(theme)) return NextResponse.json({ error: "Tema inválido" }, { status: 400 });

  try {
    await prisma.userPreference.upsert({ where: { userId: user.id }, create: { userId: user.id, theme }, update: { theme } });
    return NextResponse.json({ theme });
  } catch (error) {
    await captureError(error, "/api/preferences");
    return NextResponse.json({ error: "Não foi possível guardar a aparência" }, { status: 500 });
  }
}
