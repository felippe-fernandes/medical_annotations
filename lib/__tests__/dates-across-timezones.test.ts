/**
 * @jest-environment node
 */
import { formatLocalDate, noteDateRange, parseDateToLocal, parseLocalDate } from '../dateUtils'

// A nota é gravada às 12:00 UTC (servidor) e notas editadas antes do hotfix, às 00:00 UTC.
// O dia mostrado tem de ser o mesmo em qualquer fuso. Este arquivo roda no fuso da máquina
// (UTC no CI) e de novo em America/Sao_Paulo, por dates-sao-paulo.test.ts.
describe(`datas em ${Intl.DateTimeFormat().resolvedOptions().timeZone}`, () => {
  it.each(['2026-03-10T00:00:00.000Z', '2026-03-10T12:00:00.000Z', '1936-01-01T00:00:00.000Z'])(
    'mostra o dia gravado em %s',
    (stored) => {
      expect(formatLocalDate(parseDateToLocal(stored))).toBe(stored.slice(0, 10))
      expect(formatLocalDate(parseDateToLocal(new Date(stored)))).toBe(stored.slice(0, 10))
    }
  )

  it('o dia escolhido continua o mesmo depois de gravado e lido', () => {
    const stored = parseLocalDate('2026-03-10').toISOString()
    expect(formatLocalDate(parseDateToLocal(stored))).toBe('2026-03-10')
  })

  it('o período cobre as notas do primeiro e do último dia', () => {
    const { gte, lte } = noteDateRange('2026-03-10', '2026-03-10')!
    for (const stored of ['2026-03-10T00:00:00.000Z', '2026-03-10T12:00:00.000Z']) {
      expect(new Date(stored) >= gte! && new Date(stored) <= lte!).toBe(true)
    }
  })
})
