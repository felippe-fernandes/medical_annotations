import { SharedReport } from "@/components/shared-report/SharedReport";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Relatório para o médico",
  robots: { index: false, follow: false },
};

export default function ReportPage() {
  return <SharedReport />;
}
