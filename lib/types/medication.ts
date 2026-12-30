import type { StockStatus } from "@/lib/stock";

export interface MedicationChange {
  id: string;
  campo: string;
  valorAnterior: string | null;
  valorNovo: string;
  motivo: string | null;
  createdAt: string;
}

/** Uma quantidade informada por alguém. `quantity` nulo: parou de avisar. */
export interface StockRecord {
  id: string;
  quantity: number | null;
  at: string;
  /** `by` nulo é a própria pessoa que está olhando. */
  by: string | null;
}

/** Um item de GET /api/medications. */
export interface Medication {
  id: string;
  nome: string;
  dosagem: string;
  frequencia: string;
  observacoes: string | null;
  ativo: boolean;
  reminderTimes: string[];
  createdAt: string;
  changes?: MedicationChange[];
  stock?: StockStatus | null;
  stockHistory?: StockRecord[];
}
