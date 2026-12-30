/**
 * @jest-environment node
 */
import { onlyWritten } from "@/lib/ai/exam";
import { parseResults, resultLine, sniffType } from "@/lib/exams";

const bytes = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

it("o tipo vem do conteúdo, não do nome", () => {
  expect(sniffType(bytes("%PDF-1.7"))).toBe("application/pdf");
  expect(sniffType(bytes("\xff\xd8\xff\xe0"))).toBe("image/jpeg");
  expect(sniffType(bytes("\x89PNG\r\n\x1a\n"))).toBe("image/png");
  expect(sniffType(bytes("RIFF0000WEBPVP8 "))).toBe("image/webp");
  for (const other of ["<svg>", "<!DOCTYPE html>", "PK\x03\x04", "GIF89a", ""]) expect(sniffType(bytes(other))).toBeNull();
});

it("valor em branco vira não lido; linha sem nome não entra; formato errado é recusado", () => {
  const results = parseResults([{ name: " Glicose ", value: "", unit: "mg/dL" }, { value: "1" }, { name: "Ureia", value: 30 }])!;
  expect(results).toEqual([
    { name: "Glicose", value: null, unit: "mg/dL", reference: null },
    { name: "Ureia", value: "30", unit: null, reference: null },
  ]);
  expect(resultLine(results[0])).toBe("Glicose: não lido");
  for (const bad of [null, "x", [1], Array(101).fill({ name: "a" })]) expect(parseResults(bad)).toBeNull();
});

it("em PDF, o que a IA devolve e não está escrito no arquivo não passa", () => {
  const text = "HEMOGLOBINA ....: 13,5 g/dL   Referência: 12,0 a 16,0\nLeucócitos 15.200 /mm3\nGlicose: amostra insuficiente";
  const row = (name: string, value: string, unit: string | null = null) => ({ name, value, unit, reference: null });
  expect(
    onlyWritten(
      [
        { ...row("Hemoglobina", "13,5", "g/dL"), reference: "12,0 a 16,0" },
        row("Leucocitos", "15.200", "/mm3"),
        // Pedaços de um número maior não contam.
        row("Hemoglobina", "5"),
        row("Leucócitos", "200", "mg"),
        row("Glicose", "99"),
        row("Ferritina", "80"),
      ],
      text
    )
  ).toEqual([
    { name: "Hemoglobina", value: "13,5", unit: "g/dL", reference: "12,0 a 16,0" },
    { name: "Leucocitos", value: "15.200", unit: "/mm3", reference: null },
    { name: "Hemoglobina", value: null, unit: null, reference: null },
    { name: "Leucócitos", value: null, unit: null, reference: null },
    { name: "Glicose", value: null, unit: null, reference: null },
  ]);
});
