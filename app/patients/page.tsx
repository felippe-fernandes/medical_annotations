import { parseDateToLocal } from "@/lib/dateUtils";
import { Logo } from "@/components/layout/Logo";
import { ownedPatient } from "@/lib/db/scope";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth/session";
import { Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function PatientsPage() {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const patients = await prisma.patient.findMany({
    where: ownedPatient(user.id),
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { dailyNotes: { where: { deletedAt: null } } }
      }
    }
  });

  return (
    <div className="min-h-screen ">
      <div className="max-w-2xl mx-auto p-4">
        {/* Header with Logo */}
        <div className="mb-6">
          <Logo />
        </div>

        {/* Action Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-foreground">Pacientes</h1>
          <Link
            href="/patients/new"
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
          >
            <Plus size={20} />
            <span>Novo</span>
          </Link>
        </div>

        {/* Patients List */}
        {patients.length === 0 ? (
          <div className="bg-card rounded-lg shadow p-8 text-center">
            <p className="text-muted-foreground mb-4">Nenhum paciente cadastrado ainda</p>
            <Link
              href="/patients/new"
              className="inline-flex items-center gap-2 text-primary hover:text-primary"
            >
              <Plus size={20} />
              <span>Adicionar primeiro paciente</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {patients.map((patient: any) => (
              <Link
                key={patient.id}
                href={`/patients/${patient.id}`}
                className="block bg-card rounded-lg shadow p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-foreground">{patient.nome}</h3>
                    {patient.dataNascimento && (
                      <p className="text-sm text-muted-foreground">
                        {parseDateToLocal(patient.dataNascimento).toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">
                      {patient._count.dailyNotes} {patient._count.dailyNotes === 1 ? 'anotação' : 'anotações'}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
