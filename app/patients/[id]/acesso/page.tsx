import { AccessManager, type Person } from "@/components/access/AccessManager";
import { Page, PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/session";
import { activePatient, ehDaPessoa } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

export default async function AccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();

  const patient = await prisma.patient.findFirst({
    where: { id, ...activePatient(user.id, "admin") },
    select: { nome: true, userId: true },
  });
  if (!patient) notFound();

  const members = await prisma.patientMember.findMany({
    where: { patientId: id, removedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, userId: true, nivel: true },
  });
  const users = await prisma.user.findMany({
    where: { id: { in: [patient.userId, ...members.flatMap((m) => m.userId ?? [])] } },
    select: { id: true, name: true, email: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  const creator = byId.get(patient.userId);

  const people: Person[] = members.map((m) => ({
    id: m.id,
    email: m.email,
    nome: (m.userId && byId.get(m.userId)?.name) || null,
    nivel: m.nivel,
    pendente: !m.userId,
    voce: ehDaPessoa(user.id, m),
  }));

  return (
    <Page>
      <PageHeader back={{ href: `/patients/${id}`, label: patient.nome }} title="Quem tem acesso" />
      <AccessManager
        patientId={id}
        creator={{ nome: creator?.name || null, email: creator?.email ?? "", voce: ehDaPessoa(user.id, patient) }}
        people={people}
      />
    </Page>
  );
}
