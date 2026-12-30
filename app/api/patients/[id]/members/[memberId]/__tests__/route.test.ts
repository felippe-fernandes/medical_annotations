/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { DELETE, PUT } from '../route'

jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>
const params = { params: Promise.resolve({ id: 'p1', memberId: 'm1' }) }
const put = (nivel: string) => PUT(new Request('http://localhost/x', { method: 'PUT', body: JSON.stringify({ nivel }) }), params)

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.patientMember.findFirst.mockResolvedValue({ id: 'm1', userId: 'u2' })
  db.patientMember.update.mockResolvedValue({ id: 'm1' })
})

it.each([
  ['remover', () => DELETE(new Request('http://localhost/x', { method: 'DELETE' }), params)],
  ['rebaixar para só ver', () => put('parente')],
])('%s revoga os links que a pessoa gerou deste paciente', async (_, act) => {
  expect((await act()).status).toBe(200)

  expect(db.reportLink.updateMany.mock.calls[0][0]).toEqual({
    where: { patientId: 'p1', createdById: 'u2', revokedAt: null },
    data: { revokedAt: expect.any(Date) },
  })
})

it('quem continua podendo anotar fica com os links', async () => {
  expect((await put('cuidadora')).status).toBe(200)
  expect(db.reportLink.updateMany).not.toHaveBeenCalled()
})
