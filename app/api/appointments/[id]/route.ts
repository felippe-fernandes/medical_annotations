import { isStatus, parseAppointment, pickState } from "@/lib/appointments";
import { getUser } from "@/lib/auth/session";
import { audited } from "@/lib/db/audit";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const ACTIONS = { agendada: "reaberta", realizada: "realizada", cancelada: "cancelada" };

/** Edita os campos, ou muda só a situação quando o corpo traz `status`. Guarda como estava antes. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  try {
    const { id } = await params;
    const current = await prisma.appointment.findFirst({
      where: { id, patient: activePatient(user.id, "cuidadora") },
    });
    if (!current) return NextResponse.json({ error: "Consulta não encontrada" }, { status: 404 });

    const body = await request.json().catch(() => null);
    const status = body?.status;
    let data;
    if (status !== undefined) {
      if (!isStatus(status)) return NextResponse.json({ error: "Situação inválida" }, { status: 400 });
      // Duas pessoas tocando no mesmo botão: a segunda fica sabendo, sem registrar de novo.
      if (status === current.status) {
        return NextResponse.json({ error: "Outra pessoa já fez essa mudança. A tela foi atualizada." }, { status: 409 });
      }
      data = { status };
    } else {
      const fields = parseAppointment(body);
      if (typeof fields === "string") return NextResponse.json({ error: fields }, { status: 400 });
      data = fields;
    }

    const action = isStatus(status) ? ACTIONS[status] : "editada";
    await audited(user.id, "update", "appointment", (tx) =>
      tx.appointment.update({
        where: { id },
        data: { ...data, events: { create: { ...pickState(current), action, authorId: user.id } } },
      })
    );
    return NextResponse.json({ id });
  } catch (error) {
    await captureError(error, "/api/appointments/[id]");
    return NextResponse.json({ error: "Não foi possível salvar a consulta" }, { status: 500 });
  }
}
