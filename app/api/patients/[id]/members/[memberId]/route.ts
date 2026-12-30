import { isNivel } from "@/lib/access";
import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string; memberId: string }> };

const ROTA = "/api/patients/[id]/members/[memberId]";
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Só admin, e só em quem ainda tem acesso a este paciente. Quem criou não está na lista. */
async function change(params: Params["params"], action: "update" | "delete", data: Prisma.PatientMemberUpdateInput) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const { id, memberId } = await params;
    const member = await prisma.patientMember.findFirst({
      where: { id: memberId, removedAt: null, patient: { id, ...activePatient(user.id, "admin") } },
    });
    if (!member) return refuse("Pessoa não encontrada", 404);

    await audited(user.id, action, "member", async (tx) => {
      // Sem poder anotar, os links para o médico que a pessoa gerou morrem de vez.
      if (member.userId && (action === "delete" || data.nivel === "parente")) {
        await tx.reportLink.updateMany({
          where: { patientId: id, createdById: member.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.patientMember.update({ where: { id: memberId }, data });
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    await captureError(error, ROTA);
    return refuse("Não foi possível alterar", 500);
  }
}

// PUT - Change the access level
export async function PUT(request: Request, { params }: Params) {
  const body = await request.json().catch(() => null);
  if (!isNivel(body?.nivel)) return refuse("Escolha o que a pessoa vai poder fazer.", 400);
  return change(params, "update", { nivel: body.nivel });
}

// DELETE - Remove the access (the record stays)
export async function DELETE(request: Request, { params }: Params) {
  return change(params, "delete", { removedAt: new Date() });
}
