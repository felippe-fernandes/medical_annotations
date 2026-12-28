import { ageOn, friendlyDay, longDay, shortDay } from '@/lib/friendlyDate'

it.each([
  ['2026-12-28', 'hoje'],
  ['2026-12-27', 'ontem'],
  ['2026-12-20', '20 de dezembro'],
  ['2025-12-20', '20 de dezembro de 2025'],
])('%s vira "%s"', (day, expected) => {
  expect(friendlyDay(day, '2026-12-28')).toBe(expected)
})

it('escreve o dia da semana em português, com acento', () => {
  expect(longDay('2026-12-28')).toBe('segunda-feira, 28 de dezembro')
  expect(shortDay('2026-12-26')).toBe('sáb 26')
})

it.each([
  ['1948-03-12', 78],
  ['1948-12-28', 78],
  ['1948-12-29', 77],
])('quem nasceu em %s tem %i anos em 28/12/2026', (birth, age) => {
  expect(ageOn(birth, '2026-12-28')).toBe(age)
})
