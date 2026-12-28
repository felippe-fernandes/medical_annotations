import { friendlyDay, longDay, shortDay } from '@/lib/friendlyDate'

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
