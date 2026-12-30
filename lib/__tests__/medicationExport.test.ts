import { medicationSections, medicationText, type ExportMedication } from "@/lib/medication-export";

const med = (nome: string, extra: Partial<ExportMedication> = {}): ExportMedication => ({
  nome, dosagem: "5 mg", frequencia: "1x ao dia", observacoes: null, ativo: true, reminderTimes: [], ...extra,
});

it("agrupa por horário, com os sem horário, as observações e os suspensos depois", () => {
  const sections = medicationSections([
    med("B", { reminderTimes: ["20:00", "08:00"], observacoes: " em jejum " }),
    med("A", { reminderTimes: ["08:00"] }),
    med("C", { frequencia: "se dor" }),
    med("D", { ativo: false, reminderTimes: ["12:00"], observacoes: "antiga" }),
  ]);
  expect(medicationText("Maria", "2026-12-30", sections)).toBe(
    [
      "*Remédios de Maria*\nGerado em 30/12/2026",
      "*08:00*\n• B 5 mg (1x ao dia)\n• A 5 mg (1x ao dia)",
      "*20:00*\n• B 5 mg (1x ao dia)",
      "*Sem horário marcado*\n• C 5 mg (se dor)",
      "*Observações*\n• B: em jejum",
      "*Suspensos*\n• D 5 mg (suspenso)",
    ].join("\n\n")
  );
});

it("sem nenhum horário, uma lista só; sem remédio, diz que não há", () => {
  expect(medicationSections([med("A")])).toEqual([{ title: "Em uso", lines: ["A 5 mg (1x ao dia)"] }]);
  expect(medicationText("Jo*ão", "2026-01-02", [])).toBe(
    "*Remédios de João*\nGerado em 02/01/2026\n\nNenhum remédio cadastrado."
  );
});
