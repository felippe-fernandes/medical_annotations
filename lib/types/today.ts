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
  /** Parente só vê. */
  podeAnotar: boolean;
  todayNote: DayNote | null;
  /** Os sete dias que terminam hoje, do mais recente ao mais antigo. */
  week: { date: string; note: DayNote | null }[];
  medications: { id: string; nome: string; dosagem: string; frequencia: string }[];
}
