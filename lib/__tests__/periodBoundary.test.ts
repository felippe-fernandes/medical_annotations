/**
 * @jest-environment <rootDir>/test/jsdom-sao-paulo.js
 *
 * "Últimos 7 dias" tem de contar as mesmas notas na Home, no PDF e no resumo com IA.
 * A Home e a IA filtram no banco por noteDateRange; o PDF filtra no navegador.
 */
import { noteDateRange, parseLocalDate } from '@/lib/dateUtils'
import { generatePatientPDF } from '@/lib/pdf-export'
import { presetRange } from '@/lib/period'

const printed: string[] = []
jest.mock('jspdf', () => ({
  jsPDF: jest.fn(
    () =>
      new Proxy(
        {
          internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 }, getNumberOfPages: () => 1 },
          text: (text: unknown) => printed.push(String(text)),
          splitTextToSize: (text: string) => [text],
          getTextWidth: () => 1,
        } as Record<string, unknown>,
        { get: (target, name: string) => target[name] ?? (() => undefined) }
      )
  ),
}))

// 7 dias terminando em 28/12: entram 22 e 28; ficam fora 21 e 29.
const days = ['2026-12-21T12:00:00.000Z', '2026-12-22T00:00:00.000Z', '2026-12-28T12:00:00.000Z', '2026-12-29T12:00:00.000Z']
const range = presetRange('7', '2026-12-28', null)

it('a consulta ao banco (Home e IA) inclui o primeiro e o último dia, e só eles e o meio', () => {
  const { gte, lte } = noteDateRange(range.start, range.end)!
  expect(days.filter((day) => new Date(day) >= gte! && new Date(day) <= lte!)).toEqual([days[1], days[2]])
})

it('o PDF conta as mesmas', () => {
  const dailyNotes = days.map((data, i) => ({ id: String(i), data: new Date(data), tags: [], hourlyNotes: [] }))

  generatePatientPDF({ nome: 'Sintético', dailyNotes } as never, {
    startDate: parseLocalDate(range.start),
    endDate: parseLocalDate(range.end),
  })

  expect(printed).toContain('Total de Anotações: 2')
})
