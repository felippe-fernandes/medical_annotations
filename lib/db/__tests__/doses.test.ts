/**
 * @jest-environment node
 */
import { dosesOfDay } from '@/lib/db/doses'
import { prisma } from '@/lib/prisma'

jest.mock('@/lib/db/authors', () => ({ authorNames: jest.fn(async () => new Map([['u2', 'Marta']])) }))
jest.mock('@/lib/prisma')

const medication = (givenById: string) => ({
  id: 'm1', patientId: 'p1', nome: 'Remédio', dosagem: '5 mg', ativo: true, reminderTimes: ['08:00', '20:00'],
  doses: [{ id: 'd1', time: '08:00', givenById, givenAt: new Date('2027-01-01T11:05:00.000Z') }],
})
const find = prisma.medication.findMany as jest.Mock

it('o estado é do paciente: muda só o nome conforme quem olha', async () => {
  find.mockResolvedValue([medication('u2')])

  const mine = (await dosesOfDay('u2', ['p1'], '2027-01-01')).get('p1')!
  const other = (await dosesOfDay('u1', ['p1'], '2027-01-01')).get('p1')!

  expect(mine.map((d) => [d.time, d.given?.by])).toEqual([['08:00', null], ['20:00', undefined]])
  expect(other[0].given).toEqual({ id: 'd1', by: 'Marta', at: '2027-01-01T11:05:00.000Z' })
  expect(find.mock.calls[0][0].select.doses.where).toEqual({ day: '2027-01-01', active: true })
})

it('quem não informou o nome aparece como "outra pessoa"', async () => {
  find.mockResolvedValue([medication('u9')])
  expect((await dosesOfDay('u1', ['p1'], '2027-01-01')).get('p1')![0].given?.by).toBe('outra pessoa')
})
