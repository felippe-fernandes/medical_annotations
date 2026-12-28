import { PatientForm } from "@/components/patients/PatientForm";
import { requireUser } from "@/lib/auth/session";
import { Page, PageHeader } from "@/components/ui/page";

export default async function NewPatientPage() {
  await requireUser();

  return (
    <Page>
      <PageHeader back={{ href: "/patients", label: "Pacientes" }} title="Novo paciente" />
      <PatientForm />
    </Page>
  );
}
