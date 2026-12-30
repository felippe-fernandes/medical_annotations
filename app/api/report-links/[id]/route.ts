import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { manageableLinks } from "@/lib/db/reportLinks";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Revoga: o link para de abrir na hora. A linha fica. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

    const { id } = await params;
    const link = await prisma.reportLink.findFirst({ where: { id, ...manageableLinks(user.id) } });
    if (!link) return NextResponse.json({ error: "Link não encontrado" }, { status: 404 });

    if (!link.revokedAt) {
      await audited(user.id, "revoke", "report_link", (tx) =>
        tx.reportLink.update({ where: { id }, data: { revokedAt: new Date() } })
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, "/api/report-links/[id]");
    return NextResponse.json({ error: "Não foi possível revogar o link" }, { status: 500 });
  }
}
