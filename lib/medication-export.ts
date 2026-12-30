/**
 * A lista de remédios para mandar a alguém. Só o que está cadastrado; vai para o navegador e
 * para o servidor, por isso não depende de nada.
 */
export interface ExportMedication {
  nome: string;
  dosagem: string;
  frequencia: string;
  observacoes: string | null;
  ativo: boolean;
  reminderTimes: string[];
}

export interface Section {
  title: string;
  lines: string[];
}

const line = (med: ExportMedication) => `${med.nome} ${med.dosagem} (${med.frequencia})`;

/** Por horário quando há horários; o que foi desativado vai por último, marcado como suspenso. */
export function medicationSections(medications: ExportMedication[]): Section[] {
  const inUse = medications.filter((med) => med.ativo);
  const times = [...new Set(inUse.flatMap((med) => med.reminderTimes))].sort();
  const untimed = inUse.filter((med) => med.reminderTimes.length === 0);

  return [
    ...times.map((time) => ({ title: time, lines: inUse.filter((med) => med.reminderTimes.includes(time)).map(line) })),
    { title: times.length ? "Sem horário marcado" : "Em uso", lines: untimed.map(line) },
    {
      title: "Observações",
      lines: inUse.filter((med) => med.observacoes?.trim()).map((med) => `${med.nome}: ${med.observacoes!.trim()}`),
    },
    {
      title: "Suspensos",
      lines: medications.filter((med) => !med.ativo).map((med) => `${med.nome} ${med.dosagem} (suspenso)`),
    },
  ].filter((section) => section.lines.length > 0);
}

export const exportDay = (day: string) => day.split("-").reverse().join("/");

/** Com o negrito do WhatsApp (*assim*) nos títulos. */
export function medicationText(patient: string, day: string, sections: Section[]) {
  // Um asterisco no nome quebraria o negrito.
  const bold = (text: string) => `*${text.replace(/\*/g, "")}*`;
  return [
    `${bold(`Remédios de ${patient}`)}\nGerado em ${exportDay(day)}`,
    ...(sections.length
      ? sections.map(({ title, lines }) => [bold(title), ...lines.map((text) => `• ${text}`)].join("\n"))
      : ["Nenhum remédio cadastrado."]),
  ].join("\n\n");
}
