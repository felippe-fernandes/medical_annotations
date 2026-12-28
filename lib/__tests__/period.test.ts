import { lastConsultDay, notesInPeriod, presetRange } from '@/lib/period'

const notes = [
  { day: '2026-12-30', tags: ['Consulta médica'] },
  { day: '2026-12-22', tags: ['Ansiedade'] },
  { day: '2026-12-21', tags: [] },
  { day: '2026-12-10', tags: ['Consulta médica'] },
]
const days = (preset: '7' | '30' | 'consulta' | 'tudo', tags: string[] = []) =>
  notesInPeriod(notes, presetRange(preset, '2026-12-28', lastConsultDay(notes, '2026-12-28')), tags).map((n) => n.day)

it('conta sete dias com hoje', () => {
  expect(presetRange('7', '2026-12-28', null)).toEqual({ start: '2026-12-22', end: '2026-12-28' })
  expect(days('7')).toEqual(['2026-12-22'])
})

it('"desde a última consulta" ignora a consulta marcada para depois de hoje', () => {
  expect(days('consulta')).toEqual(['2026-12-22', '2026-12-21', '2026-12-10'])
})

it('"tudo" não limita, e as marcações filtram', () => {
  expect(days('tudo')).toHaveLength(4)
  expect(days('30', ['Ansiedade'])).toEqual(['2026-12-22'])
})
