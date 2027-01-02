/**
 * O que a página do link mostra. Não exige conta: quem tem o token vê o relatório daquele
 * paciente e período, e nada mais. Por isso o token vem no corpo, nunca no endereço.
 */
import { reportData } from "@/lib/db/report";
import { openLink, WITHOUT_ACCOUNT } from "@/lib/db/reportLinks";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const headers = { "Cache-Control": "no-store" };
// A mesma resposta para vencido, revogado e inexistente: não diz qual foi o caso.
const gone = () => NextResponse.json({ error: "Este link não vale mais." }, { status: 404, headers });

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const opened = await openLink(body?.token);
    if (!opened) return gone();
    const { link, patient } = opened;

    // Quando abriu, sem conteúdo. Se não der para registrar, não abre.
    await prisma.auditLog.create({
      data: { userId: WITHOUT_ACCOUNT, action: "open", entity: "report_link", entityId: link.id },
    });

    const { periodStart, periodEnd, tags, expiresAt, focus } = link;
    const report = await reportData(patient, link, new Date().toISOString().slice(0, 10));
    return NextResponse.json({ periodStart, periodEnd, tags, expiresAt, focus, report }, { headers });
  } catch (error) {
    await captureError(error, "/api/shared-report");
    return NextResponse.json({ error: "Não foi possível abrir agora. Tente de novo." }, { status: 500, headers });
  }
}
