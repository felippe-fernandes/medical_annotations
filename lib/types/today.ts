import type { Compartilhamento } from "@/lib/access";
import type { Dose } from "@/lib/doses";
import type { RecordEntry } from "@/lib/records";
import type { LowStock } from "@/lib/stock";

/** Resposta de GET /api/today. */
export interface DayNote {
  id: string;
  humor: number | null;
  horaAcordou: string | null;
  horaDormiu: string | null;
}

export interface TodayPatient {
  id: string;
  nome: string;
  /** Leitor só vê. */
  podeAnotar: boolean;
  compartilhado: Compartilhamento;
  todayNote: DayNote | null;
  /** A consulta marcada mais perto, de hoje em diante. */
  nextAppointment: { date: string; time: string; specialty: string | null; professional: string | null } | null;
  /** As doses de hoje e, até o meio-dia, as pendentes de ontem. */
  doses: Dose[];
  /** Os remédios em uso que estão acabando, pela conta. */
  lowStock: LowStock[];
  /** Registros rápidos ligados para este paciente. */
  quickTypes: string[];
  /** Os registros de hoje, do mais recente ao mais antigo. */
  records: RecordEntry[];
  /** Os sete dias que terminam hoje, do mais recente ao mais antigo. */
  week: { date: string; note: DayNote | null }[];
  medications: { id: string; nome: string; dosagem: string; frequencia: string; reminderTimes: string[] }[];
}
