import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { authorNames, signature } from "@/lib/db/authors";
import { reportExams } from "@/lib/db/exams";
import { hashToken, manageableLinks, newToken, WITHOUT_ACCOUNT } from "@/lib/db/reportLinks";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { parseReportLink } from "@/lib/report-links";
import { NextResponse } from "next/server";

const ROTA = "/api/report-links";
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Os links que ainda abrem, com quantas vezes foram abertos. */
export async function GET(request: Request) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const patientId = new URL(request.url).searchParams.get("patientId") ?? "";
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, ...activePatient(user.id, "cuidadora") },
      select: { id: true },
    });
    if (!patient) return refuse("Paciente não encontrado", 404);

    const links = await prisma.reportLink.findMany({
      where: { patientId, revokedAt: null, expiresAt: { gt: new Date() }, ...manageableLinks(user.id) },
      orderBy: { createdAt: "desc" },
    });
    const opens = links.length
      ? await prisma.auditLog.findMany({
          where: { userId: WITHOUT_ACCOUNT, entity: "report_link", action: "open", entityId: { in: links.map((l) => l.id) } },
          orderBy: { createdAt: "asc" },
          select: { entityId: true, createdAt: true },
        })
      : [];
    const names = await authorNames(patientId, links.map((l) => l.createdById));

    return NextResponse.json(
      links.map(({ id, periodStart, periodEnd, tags, expiresAt, createdById }) => {
        const mine = opens.filter((open) => open.entityId === id);
        return {
          id,
          periodStart,
          periodEnd,
          tags,
          expiresAt,
          by: signature(user.id, createdById, names) ?? null,
          opens: mine.length,
          lastOpenedAt: mine.at(-1)?.createdAt ?? null,
        };
      })
    );
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível carregar os links", 500);
  }
}

/** Gera um link. O endereço só existe nesta resposta. */
export async function POST(request: Request) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const body = await request.json().catch(() => null);
    const patient = await prisma.patient.findFirst({
      where: { id: String(body?.patientId ?? ""), ...activePatient(user.id, "cuidadora") },
      select: { id: true },
    });
    if (!patient) return refuse("Paciente não encontrado", 404);

    // Um dia de folga: o aparelho pode estar num fuso à frente.
    const fields = parseReportLink(body, new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
    if (typeof fields === "string") return refuse(fields, 400);

    // Só exame deste paciente e ainda existente.
    const found = await reportExams(patient.id, fields.examIds);
    if (found.length !== fields.examIds.length) return refuse("Confira os exames escolhidos.", 400);

    const token = newToken();
    const { days, ...period } = fields;
    const link = await audited(user.id, "create", "report_link", (tx) =>
      tx.reportLink.create({
        data: {
          ...period,
          patientId: patient.id,
          createdById: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + days * 86_400_000),
        },
      })
    );
    return NextResponse.json({ id: link.id, token, expiresAt: link.expiresAt }, { status: 201 });
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível gerar o link", 500);
  }
}
