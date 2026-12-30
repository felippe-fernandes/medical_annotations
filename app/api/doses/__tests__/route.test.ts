/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { DELETE } from '../[id]/route'
import { POST } from '../route'

jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))
jest.mock('@/lib/db/doses', () => ({ dosesOfDay: jest.fn() }))
jest.mock('@/lib/db/audit', () => ({
  audited: jest.fn((_user: string, _action: string, _entity: string, write: (tx: unknown) => unknown) =>
    write(jest.requireMock('@/lib/prisma').prisma)
  ),
}))
jest.mock('@/lib/prisma', () => ({
  prisma: { medication: { findFirst: jest.fn() }, medicationDose: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() } },
}))

const db = prisma as unknown as {
  medication: { findFirst: jest.Mock }
  medicationDose: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock }
}
const { dosesOfDay } = jest.requireMock('@/lib/db/doses') as { dosesOfDay: jest.Mock }
const { audited } = jest.requireMock('@/lib/db/audit') as { audited: jest.Mock }

const day = new Date().toISOString().slice(0, 10)
const post = (body: object) => POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify(body) }))
const mark = () => post({ medicationId: 'm1', day, time: '08:00' })
const undo = () => DELETE(new Request('http://localhost/x'), { params: Promise.resolve({ id: 'd1' }) })

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.medication.findFirst.mockResolvedValue({ patientId: 'p1', ativo: true, reminderTimes: ['08:00'] })
  db.medicationDose.findFirst.mockResolvedValue({ id: 'd1' })
  db.medicationDose.create.mockResolvedValue({ id: 'd1' })
  db.medicationDose.update.mockResolvedValue({ id: 'd1' })
})

it('sem sessão não grava', async () => {
  ;(getUser as jest.Mock).mockResolvedValue(null)
  expect((await mark()).status).toBe(401)
  expect((await undo()).status).toBe(401)
})

it('marca em nome de quem está logado, só para quem pode anotar, e registra na auditoria', async () => {
  expect((await mark()).status).toBe(201)
  expect(db.medication.findFirst.mock.calls[0][0].where).toEqual({ id: 'm1', deletedAt: null, patient: activePatient('u1', 'cuidadora') })
  expect(db.medicationDose.create.mock.calls[0][0].data).toEqual({ medicationId: 'm1', day, time: '08:00', givenById: 'u1' })
  expect(audited.mock.calls[0].slice(0, 3)).toEqual(['u1', 'create', 'dose'])
})

it('o segundo a marcar fica sabendo quem já deu', async () => {
  db.medicationDose.create.mockRejectedValue(
    new Prisma.PrismaClientKnownRequestError('repetida', { code: 'P2002', clientVersion: 'x' })
  )
  const given = { id: 'd0', by: 'Marta', at: '2027-01-01T11:00:00.000Z' }
  dosesOfDay.mockResolvedValue(new Map([['p1', [{ medicationId: 'm1', time: '08:00', given }]]]))

  const response = await mark()

  expect(response.status).toBe(409)
  expect((await response.json()).given).toEqual(given)
})

it('recusa horário que não está no lembrete e remédio desativado', async () => {
  expect((await post({ medicationId: 'm1', day, time: '09:00' })).status).toBe(409)
  db.medication.findFirst.mockResolvedValue({ patientId: 'p1', ativo: false, reminderTimes: ['08:00'] })
  expect((await mark()).status).toBe(409)
  expect(db.medicationDose.create).not.toHaveBeenCalled()
})

it.each([[{ medicationId: 'm1', day: '2020-01-01', time: '08:00' }], [{ medicationId: 'm1', day, time: '8h' }], [{ day, time: '08:00' }]])(
  'recusa %j',
  async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(db.medicationDose.create).not.toHaveBeenCalled()
  }
)

it('quem não pode anotar recebe "não encontrado"', async () => {
  db.medication.findFirst.mockResolvedValue(null)
  db.medicationDose.findFirst.mockResolvedValue(null)

  expect((await mark()).status).toBe(404)
  expect((await undo()).status).toBe(404)
  expect(db.medicationDose.create).not.toHaveBeenCalled()
  expect(db.medicationDose.update).not.toHaveBeenCalled()
})

it('desfazer não apaga: guarda quem desfez', async () => {
  expect((await undo()).status).toBe(200)
  const { data } = db.medicationDose.update.mock.calls[0][0]
  expect(data).toMatchObject({ active: null, undoneById: 'u1' })
  expect(audited.mock.calls[0].slice(0, 3)).toEqual(['u1', 'delete', 'dose'])
})
