import { instantOf, isOffset, localNow, parseTimes, previousDay, timesOfDay, yesterdayTimes } from '@/lib/doses'

it('aceita só horários, em ordem e sem repetir', () => {
  expect(parseTimes(['20:00', '08:00', '20:00'])).toEqual(['08:00', '20:00'])
  expect(parseTimes([])).toEqual([])
  expect(parseTimes(['8h'])).toBeNull()
  expect(parseTimes(['24:00'])).toBeNull()
  expect(parseTimes('08:00')).toBeNull()
  expect(parseTimes(Array(13).fill('08:00'))).toBeNull()
})

it('o dia e a hora são os do aparelho', () => {
  const now = Date.parse('2027-01-01T02:00:00Z')
  // Brasil: três horas atrás do UTC, ainda no dia anterior.
  expect(localNow(180, now)).toEqual({ day: '2026-12-31', time: '23:00' })
  expect(localNow(-540, now)).toEqual({ day: '2027-01-01', time: '11:00' })
  expect(previousDay('2027-01-01')).toBe('2026-12-31')
  expect(instantOf('2026-12-31', '23:00', 180).toISOString()).toBe('2027-01-01T02:00:00.000Z')
  expect([180, -840, 720].every(isOffset)).toBe(true)
  expect([NaN, 1000, 1.5, '180'].some(isOffset)).toBe(false)
})

describe('o que ficou pendente ontem', () => {
  const yesterday = '2026-12-31'
  const base = { ativo: true, reminderTimes: ['08:00', '23:00'], createdAt: new Date('2026-12-01T12:00:00Z'), changes: [] }
  const change = (campo: string, valorAnterior: string, at: string) => ({ campo, valorAnterior, createdAt: new Date(at) })
  const pending = (medication: Partial<Parameters<typeof yesterdayTimes>[0]>) => yesterdayTimes({ ...base, ...medication }, yesterday, 180)

  it('traz os horários que já valiam', () => {
    expect(pending({})).toEqual(['08:00', '23:00'])
  })

  it('horário criado hoje, ou remédio cadastrado hoje, não vira pendência', () => {
    expect(pending({ reminderTimes: ['23:00'], changes: [change('horarios', '', '2027-01-01T12:00:00Z')] })).toEqual([])
    expect(pending({ createdAt: new Date('2027-01-01T12:00:00Z') })).toEqual([])
    // Cadastrado ontem às 20:00: só o das 23:00 existia.
    expect(pending({ createdAt: new Date('2026-12-31T23:00:00Z') })).toEqual(['23:00'])
  })

  it('horário trocado hoje mantém o de ontem, não o novo', () => {
    expect(pending({ reminderTimes: ['21:00'], changes: [change('horarios', '23:00', '2027-01-01T12:00:00Z')] })).toEqual(['23:00'])
  })

  it('desativado agora, ou desativado naquela hora, não pede dose', () => {
    expect(pending({ ativo: false })).toEqual([])
    // Reativado hoje: ontem estava desativado.
    expect(pending({ changes: [change('ativo', 'false', '2027-01-01T12:00:00Z')] })).toEqual([])
  })
})

it('mudar o horário no meio do dia não esconde a dose que já foi dada', () => {
  const medication = { ativo: true, reminderTimes: ['09:00', '20:00'] }
  expect(timesOfDay(medication, ['08:00'])).toEqual(['08:00', '09:00', '20:00'])
  // Desativado não fica pendente, mas o que foi dado continua contado.
  expect(timesOfDay({ ...medication, ativo: false }, ['08:00'])).toEqual(['08:00'])
})
