import { parseReportLink, periodLabel, reportUrl } from '@/lib/report-links'

const latest = '2027-01-02'

it('vale 7 dias se nada for escolhido, e o período tem fim', () => {
  expect(parseReportLink({ start: '', end: '2027-01-01' }, latest)).toEqual({
    periodStart: null, periodEnd: '2027-01-01', tags: [], examIds: [], focus: null, days: 7,
  })
  expect(parseReportLink({ start: '2026-12-26', end: '2027-01-01', tags: ['exame'], days: 30 }, latest)).toMatchObject({
    periodStart: '2026-12-26', tags: ['exame'], days: 30,
  })
})

it.each([
  [{}],
  [{ end: '2027-01-03' }],
  [{ end: '2027-13-01' }],
  [{ start: '2027-01-02', end: '2027-01-01' }],
  [{ end: '2027-01-01', days: 365 }],
  [{ end: '2027-01-01', days: '7' }],
  [{ end: '2027-01-01', tags: 'exame' }],
  [{ end: '2027-01-01', examIds: 'x' }],
  [{ end: '2027-01-01', examIds: [1] }],
])('recusa %j', (body) => {
  expect(typeof parseReportLink(body, latest)).toBe('string')
})

it('o token vai depois do #, que não chega ao servidor', () => {
  expect(new URL(reportUrl('https://exemplo.test', 'abc'))).toMatchObject({ pathname: '/relatorio', hash: '#abc' })
  expect(periodLabel({ periodStart: null, periodEnd: '2027-01-01' })).toBe('tudo até 01/01/2027')
  expect(periodLabel({ periodStart: '2026-12-26', periodEnd: '2027-01-01' })).toBe('26/12/2026 a 01/01/2027')
})
