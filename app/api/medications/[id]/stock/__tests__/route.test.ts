/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { POST } from '../route'

jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))

const db = prisma as unknown as { medication: { findFirst: jest.Mock }; medicationStock: { create: jest.Mock } }
const post = (body: object) =>
  POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ tzOffset: 180, ...body }) }), {
    params: Promise.resolve({ id: 'm1' }),
  })

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.medication.findFirst.mockResolvedValue({ id: 'm1' })
  db.medicationStock.create.mockResolvedValue({ id: 's1' })
})

it('guarda uma linha nova, com padrão de 1 por dose e 5 dias, só para quem pode anotar', async () => {
  expect((await post({ quantity: '30', authorId: 'outra', informed: false })).status).toBe(201)

  expect(db.medication.findFirst.mock.calls[0][0].where).toEqual({ id: 'm1', deletedAt: null, patient: activePatient('u1', 'cuidadora') })
  expect(db.medicationStock.create.mock.calls[0][0].data).toEqual({
    quantity: 30, perDose: 1, alertDays: 5, medicationId: 'm1', tzOffset: 180, authorId: 'u1',
  })
})

it('quantidade nula para o aviso', async () => {
  expect((await post({ quantity: null })).status).toBe(201)
  expect(db.medicationStock.create.mock.calls[0][0].data.quantity).toBeNull()
})

it.each([[{}], [{ quantity: 'muitos' }], [{ quantity: -1 }], [{ quantity: 10, perDose: 0 }], [{ quantity: 10, alertDays: 90 }], [{ quantity: 10, tzOffset: 'x' }]])(
  'recusa %j',
  async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(db.medicationStock.create).not.toHaveBeenCalled()
  }
)

it('sem acesso, não grava', async () => {
  db.medication.findFirst.mockResolvedValue(null)
  expect((await post({ quantity: 10 })).status).toBe(404)
  expect(db.medicationStock.create).not.toHaveBeenCalled()
})
