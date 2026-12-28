import { Logo } from "@/components/layout/Logo";
import { PatientForm } from "@/components/patients/PatientForm";
import { requireUser } from "@/lib/auth/session";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default async function NewPatientPage() {
  await requireUser();

  return (
    <div className="min-h-screen ">
      <div className="max-w-2xl mx-auto p-4">
        {/* Logo */}
        <div className="mb-4">
          <Logo />
        </div>

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Link
            href="/patients"
            className="p-2 hover:bg-accent rounded-lg transition-colors"
          >
            <ArrowLeft size={24} />
          </Link>
          <h1 className="text-2xl font-bold text-foreground">Novo Paciente</h1>
        </div>

        {/* Form */}
        <div className="bg-card rounded-lg shadow p-6">
          <PatientForm />
        </div>
      </div>
    </div>
  );
}
