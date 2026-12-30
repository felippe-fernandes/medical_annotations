/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { DELETE } from '../[id]/route'
import { POST } from '../route'

jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))

const db = prisma as unknown as {
  patient: { findFirst: jest.Mock }
  quickRecord: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock }
  auditLog: { create: jest.Mock }
}
const post = (body: object) =>
  POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ patientId: 'p1', offset: 180, ...body }) }))
const remove = () => DELETE(new Request('http://localhost/x', { method: 'DELETE' }), { params: Promise.resolve({ id: 'r1' }) })

beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers({ now: new Date('2027-01-01T01:30:00Z') })
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.patient.findFirst.mockResolvedValue({ id: 'p1', quickTypes: ['banho', 'pressao'] })
  db.quickRecord.create.mockResolvedValue({ id: 'r1' })
  db.quickRecord.findFirst.mockResolvedValue({ patientId: 'p1', authorId: 'u1' })
  db.quickRecord.update.mockResolvedValue({ id: 'r1' })
})
afterEach(() => jest.useRealTimers())

it('grava com o dia e a hora do aparelho e o autor, sem conteúdo na auditoria', async () => {
  expect((await post({ type: 'pressao', value: '130', value2: '85', authorId: 'outra' })).status).toBe(201)

  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'cuidadora') })
  expect(db.quickRecord.create.mock.calls[0][0].data).toEqual({
    type: 'pressao', value: 130, value2: 85, text: null, patientId: 'p1', day: '2026-12-31', time: '22:30', authorId: 'u1',
  })
  expect(db.auditLog.create.mock.calls[0][0].data).toEqual({ userId: 'u1', action: 'create', entity: 'record', entityId: 'r1' })
})

it.each([
  [{ type: 'temperatura', value: '400' }, 400],
  [{ type: 'banho', offset: 9999 }, 400],
  // Possível, mas desligado para este paciente.
  [{ type: 'peso', value: '60' }, 409],
])('recusa %j', async (body, status) => {
  expect((await post(body)).status).toBe(status)
  expect(db.quickRecord.create).not.toHaveBeenCalled()
})

it('quem não pode anotar não grava', async () => {
  db.patient.findFirst.mockResolvedValue(null)
  expect((await post({ type: 'banho' })).status).toBe(404)
  expect(db.quickRecord.create).not.toHaveBeenCalled()
})

it('apagar o próprio registro só marca a linha', async () => {
  expect((await remove()).status).toBe(200)
  expect(db.quickRecord.update.mock.calls[0][0].data).toEqual({ deletedAt: new Date(), deletedById: 'u1' })
})

it('o registro de outra pessoa só o administrador apaga', async () => {
  db.quickRecord.findFirst.mockResolvedValue({ patientId: 'p1', authorId: 'u2' })
  db.patient.findFirst.mockResolvedValue(null)
  expect((await remove()).status).toBe(404)
  expect(db.quickRecord.update).not.toHaveBeenCalled()
  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'admin') })

  db.patient.findFirst.mockResolvedValue({ id: 'p1' })
  expect((await remove()).status).toBe(200)
})
