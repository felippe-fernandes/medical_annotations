import { DEFAULT_TYPES, enabledTypes, parseRecord, recordLine, reportRecords, unusual, type RecordValue } from '@/lib/records'

const parsed = (input: object) => parseRecord(input) as RecordValue

it('escreve cada registro como a pessoa lê', () => {
  expect(
    [
      { type: 'pressao', value: '120', value2: '80' },
      { type: 'temperatura', value: '36,5' },
      { type: 'peso', value: 62 },
      { type: 'glicemia', value: '110' },
      { type: 'dor', value: 0 },
      { type: 'banho', value: 9, text: 'ignorado' },
      { type: 'alimentacao', text: 'Comeu pouco' },
      { type: 'intercorrencia', text: ' Caiu no quarto ' },
    ].map((input) => recordLine(parsed(input)))
  ).toEqual([
    'Pressão: 120 por 80 mmHg',
    'Temperatura: 36,5 °C',
    'Peso: 62 kg',
    'Glicemia: 110 mg/dL',
    'Dor: 0 de 10',
    'Banho',
    'Alimentação: Comeu pouco',
    'Intercorrência: Caiu no quarto',
  ])
})

it.each([
  [{ type: 'outro' }, 'desconhecido'],
  [{ type: 'pressao', value: '12' }, 'os dois números'],
  [{ type: 'pressao', value: '12', value2: '8' }, 'confira'],
  [{ type: 'pressao', value: '80', value2: '120' }, 'maior que o segundo'],
  [{ type: 'temperatura', value: '365' }, 'de 30 a 45 °C'],
  [{ type: 'temperatura', value: '36,55' }, 'confira'],
  [{ type: 'glicemia', value: '1.2' }, 'confira'],
  [{ type: 'dor', value: 11 }, 'de 0 a 10'],
  [{ type: 'evacuacao', text: 'qualquer' }, 'escolha'],
  [{ type: 'intercorrencia', text: '  ' }, 'escreva'],
  [{ type: 'intercorrencia', text: 'x'.repeat(501) }, 'no máximo'],
])('recusa %j explicando', (input, message) => {
  expect(parseRecord(input)).toEqual(expect.stringContaining(message))
})

it('número possível mas pouco comum pede conferência, sem recusar', () => {
  expect(unusual(parsed({ type: 'temperatura', value: '41' }))).toMatch('Confira')
  expect(unusual(parsed({ type: 'pressao', value: '210', value2: '90' }))).toMatch('Confira')
  expect(unusual(parsed({ type: 'pressao', value: '120', value2: '80' }))).toBeNull()
  expect(unusual(parsed({ type: 'temperatura', value: '36' }))).toBeNull()
  expect(unusual(parsed({ type: 'banho' }))).toBeNull()
})

it('vêm poucos ligados, e chave desconhecida não entra', () => {
  expect(DEFAULT_TYPES).toHaveLength(4)
  expect(enabledTypes(['banho', 'x', 'pressao', 'banho']).map((t) => t.key)).toEqual(['pressao', 'banho'])
})

it('o relatório agrupa por dia, do mais recente, com as horas em ordem', () => {
  const at = (day: string, time: string) => ({ day, time })
  const records = [at('2027-01-01', '10:00'), at('2027-01-02', '18:00'), at('2027-01-02', '07:00'), at('2026-12-20', '08:00')]

  expect(reportRecords(records, { start: '2027-01-01', end: '2027-01-02' })).toEqual([
    ['2027-01-02', [at('2027-01-02', '07:00'), at('2027-01-02', '18:00')]],
    ['2027-01-01', [at('2027-01-01', '10:00')]],
  ])
  expect(reportRecords(records, {}, new Set(['2026-12-20']))).toEqual([['2026-12-20', [at('2026-12-20', '08:00')]]])
})
