import { MedicationsManager } from "@/components/medications/MedicationsManager";
import { Button } from "@/components/ui/button";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/states";
import { requireUser } from "@/lib/auth/session";
import { activePatient, comAcesso, pode } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { Pill } from "lucide-react";
import Link from "next/link";

export default async function MedicationsPage() {
  const user = await requireUser();
  const patients = await prisma.patient.findMany({
    where: activePatient(user.id, "parente"),
    orderBy: { createdAt: "desc" },
    select: { id: true, nome: true, userId: true, ...comAcesso(user.id) },
  });

  return (
    <Page>
      <PageHeader title="Medicamentos" />
      {patients.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="Nenhum paciente ainda"
          action={
            <Button asChild>
              <Link href="/patients/new">Cadastrar paciente</Link>
            </Button>
          }
        >
          Os medicamentos ficam dentro de cada paciente.
        </EmptyState>
      ) : (
        patients.map((patient) => (
          <MedicationsManager
            key={patient.id}
            patientId={patient.id}
            title={patient.nome}
            podeEditar={pode(user.id, "cuidadora", patient)}
            podeExcluir={pode(user.id, "admin", patient)}
          />
        ))
      )}
    </Page>
  );
}
