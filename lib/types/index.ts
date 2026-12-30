import type { AppointmentState } from "@/lib/appointments";
import type { ReportExam } from "@/lib/exams";
import type { HealthInfo } from "@/lib/health";
import type { ReportRecord } from "@/lib/records";
// Tipos compartilhados da aplicação

export interface LatestNote extends DailyNote {
  patient: Patient;
}

export interface PatientsWithNotes extends Patient {
  _count: {
    dailyNotes: number;
  };
}

export interface HourlyNote {
  id?: string;
  hora: string;
  descricao: string;
}

export interface DailyNote {
  id: string;
  data: Date;
  horaDormiu: string | null;
  horaAcordou: string | null;
  humor: number | null;
  detalhesExtras: string | null;
  tags: string[];
  hourlyNotes: HourlyNote[];
  /** Nome de quem escreveu, só quando foi outra pessoa. */
  autor?: string;
}

export interface Patient {
  id: string;
  nome: string;
  dataNascimento: Date | null;
  userId: string;
  dailyNotes?: DailyNote[];
}

export interface PatientData {
  appointments?: AppointmentState[];
  health?: HealthInfo;
  records?: ReportRecord[];
  /** Só os que a pessoa escolheu incluir. */
  exams?: ReportExam[];
  nome: string;
  dataNascimento: Date | null;
  dailyNotes: DailyNote[];
}
