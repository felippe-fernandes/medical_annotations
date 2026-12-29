import type { Compartilhamento } from "@/lib/access";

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
  /** Os sete dias que terminam hoje, do mais recente ao mais antigo. */
  week: { date: string; note: DayNote | null }[];
  medications: { id: string; nome: string; dosagem: string; frequencia: string }[];
}
