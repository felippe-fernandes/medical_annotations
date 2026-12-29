import { isToday, parseTimes, timesOfDay } from '@/lib/doses'

it('aceita só horários, em ordem e sem repetir', () => {
  expect(parseTimes(['20:00', '08:00', '20:00'])).toEqual(['08:00', '20:00'])
  expect(parseTimes([])).toEqual([])
  expect(parseTimes(['8h'])).toBeNull()
  expect(parseTimes(['24:00'])).toBeNull()
  expect(parseTimes('08:00')).toBeNull()
  expect(parseTimes(Array(13).fill('08:00'))).toBeNull()
})

it('só marca hoje, com folga de fuso', () => {
  const now = Date.parse('2027-01-01T02:00:00Z')
  expect(['2026-12-31', '2027-01-01', '2027-01-02'].every((day) => isToday(day, now))).toBe(true)
  expect(isToday('2026-12-30', now)).toBe(false)
  expect(isToday('ontem', now)).toBe(false)
  expect(isToday(null, now)).toBe(false)
})

it('mudar o horário no meio do dia não esconde a dose que já foi dada', () => {
  const medication = { ativo: true, reminderTimes: ['09:00', '20:00'] }
  expect(timesOfDay(medication, ['08:00'])).toEqual(['08:00', '09:00', '20:00'])
  // Desativado não fica pendente, mas o que foi dado continua contado.
  expect(timesOfDay({ ...medication, ativo: false }, ['08:00'])).toEqual(['08:00'])
})
