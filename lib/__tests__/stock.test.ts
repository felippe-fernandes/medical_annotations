import { lowStock, parseStock, stockPhrase, stockStatus, type StockEntry } from '@/lib/stock'

// Informado em 1º de janeiro às 09:00, aparelho no Brasil.
const entry = (more: Partial<StockEntry> = {}): StockEntry => ({
  quantity: 20, perDose: 1, alertDays: 5, at: '2027-01-01T12:00:00Z', tzOffset: 180, ...more,
})
const times = ['08:00', '20:00']
/** Hora do aparelho em janeiro de 2027. */
const at = (day: number, time: string) => Date.parse(`2027-01-0${day}T${time}:00-03:00`)

it('desconta só os horários que passaram desde que foi informado', () => {
  const left = (now: number) => stockStatus(entry(), times, now)!.remaining

  // Às 09:00 a dose das 08:00 de hoje já estava fora da conta informada.
  expect(left(at(1, '19:59'))).toBe(20)
  expect(left(at(1, '20:00'))).toBe(19)
  expect(left(at(2, '07:00'))).toBe(19)
  expect(left(at(3, '09:00'))).toBe(16)
})

it('conta meio comprimido e não fica negativo', () => {
  expect(stockStatus(entry({ perDose: 0.5 }), times, at(3, '09:00'))).toMatchObject({ remaining: 18, daysLeft: 18, low: false })
  expect(stockStatus(entry({ quantity: 1 }), times, at(9, '09:00'))).toMatchObject({ remaining: 0, daysLeft: 0, low: true })
})

it('avisa quando faltam os dias do limite, ou menos', () => {
  expect(stockStatus(entry({ quantity: 12 }), times, at(1, '09:00'))).toMatchObject({ daysLeft: 6, low: false })
  expect(stockStatus(entry({ quantity: 11 }), times, at(1, '09:00'))).toMatchObject({ daysLeft: 5, low: true })
  expect(stockStatus(entry({ quantity: 11, alertDays: 2 }), times, at(1, '09:00'))!.low).toBe(false)
})

it('sem quantidade, sem horários ou desativado, não há aviso', () => {
  expect(stockStatus(undefined, times)).toBeNull()
  expect(stockStatus(entry({ quantity: null }), times)).toBeNull()
  expect(stockStatus(entry({ quantity: 1 }), [])).toMatchObject({ daysLeft: null, low: false })
  const med = { id: 'm', nome: 'R', dosagem: '1', reminderTimes: times, stocks: [entry({ quantity: 0 })] }
  expect(lowStock([{ ...med, ativo: false }])).toEqual([])
  expect(lowStock([{ ...med, ativo: true }])).toHaveLength(1)
})

it('diz que é conta, não certeza', () => {
  const phrase = (quantity: number) => stockPhrase(stockStatus(entry({ quantity }), times, at(1, '09:00'))!)
  expect(phrase(0)).toBe('Pela conta, já acabou.')
  expect(phrase(1)).toBe('Pela conta, restam 1: acaba hoje.')
  expect(phrase(2)).toBe('Pela conta, restam 2: dá para mais 1 dia.')
  expect(phrase(7.5)).toBe('Pela conta, restam 7,5: dá para mais 3 dias.')
})

it('aceita vírgula e explica o que está errado', () => {
  expect(parseStock({ quantity: '7,5', perDose: '0,5', alertDays: '10' })).toEqual({ quantity: 7.5, perDose: 0.5, alertDays: 10 })
  expect(parseStock({ quantity: '' })).toEqual(expect.stringContaining('quantos há'))
  expect(parseStock({ quantity: 1, alertDays: 2.5 })).toEqual(expect.stringContaining('1 a 60'))
})
