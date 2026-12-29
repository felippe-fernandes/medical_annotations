/**
 * Rascunho da anotação, guardado só neste aparelho, para nada se perder ao fechar a tela.
 * Tem conteúdo médico: sai ao salvar, ao descartar, ao tocar em "Sair" e depois de 7 dias.
 */
import { formatLocalDate, parseDateToLocal } from "@/lib/dateUtils";

const PREFIX = "medical-notes:rascunho:";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface NoteFields {
  data: string;
  horaAcordou: string;
  horaDormiu: string;
  humor: string;
  detalhesExtras: string;
  tags: string[];
}

export interface NoteDraft {
  savedAt: number;
  /** Como a anotação estava no servidor quando a edição começou. `null` em anotação nova. */
  base: string | null;
  /** `updatedAt` da anotação que está em `base`, para o servidor notar se ela mudou. */
  versao?: string;
  fields: NoteFields;
  /** Registros por horário que ainda não foram salvos. */
  hourly: { hora: string; descricao: string }[];
  /** O registro que estava sendo digitado. */
  hora: string;
  descricao: string;
}

/** A anotação como veio do servidor, no formato dos campos da tela. */
export const noteFields = (note?: {
  data?: Date | string;
  horaAcordou?: string | null;
  horaDormiu?: string | null;
  humor?: number | null;
  detalhesExtras?: string | null;
  tags?: string[];
}): NoteFields => ({
  data: formatLocalDate(note?.data ? parseDateToLocal(note.data) : new Date()),
  horaDormiu: note?.horaDormiu || "",
  horaAcordou: note?.horaAcordou || "",
  humor: note?.humor?.toString() || "",
  detalhesExtras: note?.detalhesExtras || "",
  tags: note?.tags || [],
});

export const fingerprint = (f: NoteFields) =>
  JSON.stringify([f.data, f.horaAcordou, f.horaDormiu, f.humor, f.detalhesExtras, f.tags]);

export const draftKey = (patientId: string, noteId?: string) => `${PREFIX}${patientId}:${noteId ?? "novo"}`;

/* Armazenamento cheio ou bloqueado (aba anônima) não pode impedir de anotar: fica só sem rascunho. */
function storage<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch {
    return fallback;
  }
}

const draftKeys = () => Object.keys(localStorage).filter((key) => key.startsWith(PREFIX));

export function readDraft(key: string): NoteDraft | null {
  return storage(() => {
    for (const stored of draftKeys()) {
      const { savedAt } = JSON.parse(localStorage.getItem(stored)!) as NoteDraft;
      if (Date.now() - savedAt > MAX_AGE_MS) localStorage.removeItem(stored);
    }
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as NoteDraft) : null;
  }, null);
}

export const writeDraft = (key: string, draft: Omit<NoteDraft, "savedAt">) =>
  storage(() => localStorage.setItem(key, JSON.stringify({ ...draft, savedAt: Date.now() })), undefined);

export const removeDraft = (key: string) => storage(() => localStorage.removeItem(key), undefined);

export const clearDrafts = () => storage(() => draftKeys().forEach((key) => localStorage.removeItem(key)), undefined);
