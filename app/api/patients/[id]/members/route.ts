import { isNivel } from "@/lib/access";
import { sendEmail } from "@/lib/auth/email";
import { getUser } from "@/lib/auth/session";
import { authUrls } from "@/lib/auth/url";
import { audited } from "@/lib/db/audit";
import { linkInvites } from "@/lib/db/invites";
import { activePatient } from "@/lib/db/scope";
import { captureError } from "@/lib/observability/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** Cada convite manda um e-mail: o teto evita que uma conta vire disparador. */
const INVITES_PER_DAY = 20;

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

// POST - Invite a person to a patient
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUser();
    if (!user) return refuse("Não autorizado", 401);

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const nivel: unknown = body?.nivel;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return refuse("Confira o e-mail.", 400);
    if (!isNivel(nivel)) return refuse("Escolha o que a pessoa vai poder fazer.", 400);

    const patient = await prisma.patient.findFirst({ where: { id, ...activePatient(user.id, "admin") } });
    if (!patient) return refuse("Paciente não encontrado", 404);

    if (email === user.email.toLowerCase()) return refuse("Você já tem acesso a este paciente.", 409);
    const creator = await prisma.user.findUnique({ where: { id: patient.userId }, select: { email: true } });
    if (email === creator?.email.toLowerCase()) return refuse("Essa pessoa criou o paciente e já é Administrador.", 409);

    const key = { patientId_email: { patientId: id, email } };
    const existing = await prisma.patientMember.findUnique({ where: key });
    if (existing && !existing.removedAt) {
      return refuse("Esse e-mail já foi convidado. Mude o nível na lista.", 409);
    }

    const today = await prisma.auditLog.count({
      where: { userId: user.id, action: "invite", createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    });
    if (today >= INVITES_PER_DAY) return refuse("Muitos convites hoje. Tente de novo amanhã.", 429);

    // Quem tinha sido removida volta como convite novo, sem o acesso de antes.
    const member = await audited(user.id, "invite", "member", (tx) =>
      tx.patientMember.upsert({
        where: key,
        create: { patientId: id, email, nivel, invitedById: user.id },
        update: { nivel, invitedById: user.id, userId: null, acceptedAt: null, removedAt: null },
      })
    );

    // Quem já tem conta confirmada passa a ver agora, sem esperar o próximo login.
    const account = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerified: true } });
    if (account?.emailVerified) await linkInvites(account.id);

    // O e-mail não leva o nome do paciente nem texto digitado por alguém.
    const app = authUrls(process.env).baseURL ?? new URL(request.url).origin;
    let emailEnviado = true;
    try {
      await sendEmail({
        to: email,
        subject: "Você recebeu acesso no Medical Notes",
        text: `${user.email} convidou você para acompanhar um paciente no Medical Notes.\n\nPara ver, entre com este e-mail:\n${app}/login\n\nAinda não tem conta? Crie com este mesmo e-mail:\n${app}/register\n\nSe você não conhece quem convidou, ignore este e-mail.`,
      });
    } catch (error) {
      // O convite vale mesmo assim; a tela avisa para chamar a pessoa por fora.
      emailEnviado = false;
      await captureError(error, "/api/patients/[id]/members");
    }

    return NextResponse.json({ id: member.id, emailEnviado }, { status: 201 });
  } catch (error) {
    await captureError(error, "/api/patients/[id]/members");
    return refuse("Não foi possível convidar", 500);
  }
}
