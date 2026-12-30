/**
 * @jest-environment node
 */
import { dosesOfDay } from '@/lib/db/doses'
import { prisma } from '@/lib/prisma'

jest.mock('@/lib/db/authors', () => ({ authorNames: jest.fn(async () => new Map([['u2', 'Marta']])) }))
jest.mock('@/lib/prisma')

const medication = (givenById: string) => ({
  id: 'm1', patientId: 'p1', nome: 'Remédio', dosagem: '5 mg', ativo: true, reminderTimes: ['08:00', '20:00'],
  createdAt: new Date('2026-12-01T12:00:00.000Z'), changes: [],
  doses: [{ id: 'd1', day: '2027-01-01', time: '08:00', givenById, givenAt: new Date('2027-01-01T11:05:00.000Z') }],
})
/** Aparelho no Brasil, na hora local dada de 1º de janeiro. */
const at = (time: string) => jest.useFakeTimers({ now: new Date(`2027-01-01T${time}:00-03:00`) })
const slots = async (viewer = 'u1') => (await dosesOfDay(viewer, ['p1'], 180)).get('p1')!
afterEach(() => jest.useRealTimers())
const find = prisma.medication.findMany as jest.Mock

it('o estado é do paciente: muda só o nome conforme quem olha', async () => {
  at('13:00')
  find.mockResolvedValue([medication('u2')])

  const mine = await slots('u2')
  const other = await slots('u1')

  expect(mine.map((d) => [d.time, d.given?.by])).toEqual([['08:00', null], ['20:00', undefined]])
  expect(other[0].given).toEqual({ id: 'd1', by: 'Marta', at: '2027-01-01T11:05:00.000Z' })
  expect(find.mock.calls[0][0].select.doses.where).toEqual({ day: { in: ['2027-01-01'] }, active: true })
})

it('quem não informou o nome aparece como "outra pessoa"', async () => {
  at('13:00')
  find.mockResolvedValue([medication('u9')])
  expect((await slots())[0].given?.by).toBe('outra pessoa')
})

it('até o meio-dia mostra o que ficou pendente ontem, antes das doses de hoje', async () => {
  at('09:00')
  const given = (day: string, time: string, givenAt: string) => ({ id: `${day}-${time}`, day, time, givenById: 'u1', givenAt: new Date(givenAt) })
  find.mockResolvedValue([
    {
      ...medication('u1'),
      doses: [
        // Ontem 08:00 marcado ontem: resolvido, não volta. Ontem 20:00 marcado hoje cedo: fica para conferir.
        given('2026-12-31', '08:00', '2026-12-31T11:00:00.000Z'),
        given('2026-12-31', '20:00', '2027-01-01T10:00:00.000Z'),
      ],
    },
  ])

  expect((await slots()).map((d) => [d.yesterday, d.time, !!d.given])).toEqual([
    [true, '20:00', true],
    [false, '08:00', false],
    [false, '20:00', false],
  ])

  at('12:00')
  expect((await slots()).every((d) => !d.yesterday)).toBe(true)
})
