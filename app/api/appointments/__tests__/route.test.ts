/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { PUT } from '../[id]/route'
import { POST } from '../route'

jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))
jest.mock('@/lib/db/audit', () => ({
  audited: jest.fn((_user: string, _action: string, _entity: string, write: (tx: unknown) => unknown) =>
    write(jest.requireMock('@/lib/prisma').prisma)
  ),
}))
jest.mock('@/lib/prisma', () => ({
  prisma: { patient: { findFirst: jest.fn() }, appointment: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() } },
}))

const db = prisma as unknown as {
  patient: { findFirst: jest.Mock }
  appointment: { findFirst: jest.Mock; create: jest.Mock; update: jest.Mock }
}
const fields = { date: '2027-01-10', time: '14:00', specialty: ' Neurologia ', professional: '', place: null, notes: 'levar exames' }
const json = (body: unknown, method: string) => new Request('http://localhost/x', { method, body: JSON.stringify(body) })
const post = (body: unknown) => POST(json(body, 'POST'))
const put = (body: unknown) => PUT(json(body, 'PUT'), { params: Promise.resolve({ id: 'c1' }) })
const current = { id: 'c1', date: '2027-01-10', time: '14:00', specialty: 'Neurologia', professional: null, place: null, notes: null, status: 'agendada' }

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.patient.findFirst.mockResolvedValue({ id: 'p1' })
  db.appointment.findFirst.mockResolvedValue(current)
  db.appointment.create.mockResolvedValue({ id: 'c1' })
  db.appointment.update.mockResolvedValue({ id: 'c1' })
})

it('sem sessão não grava', async () => {
  ;(getUser as jest.Mock).mockResolvedValue(null)
  expect((await post({ patientId: 'p1', ...fields })).status).toBe(401)
  expect((await put({ status: 'cancelada' })).status).toBe(401)
})

it('marca a consulta em nome de quem está logado, só para quem pode anotar', async () => {
  const response = await post({ patientId: 'p1', ...fields, createdById: 'outra', status: 'realizada' })

  expect(response.status).toBe(201)
  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'cuidadora') })
  // O que veio a mais no corpo não entra, e os textos vêm aparados.
  expect(db.appointment.create.mock.calls[0][0].data).toEqual({
    patientId: 'p1', createdById: 'u1', date: '2027-01-10', time: '14:00',
    specialty: 'Neurologia', professional: null, place: null, notes: 'levar exames',
  })
})

it('quem não pode anotar recebe "não encontrado"', async () => {
  db.patient.findFirst.mockResolvedValue(null)
  db.appointment.findFirst.mockResolvedValue(null)

  expect((await post({ patientId: 'p1', ...fields })).status).toBe(404)
  expect((await put({ status: 'cancelada' })).status).toBe(404)
  expect(db.appointment.findFirst.mock.calls[0][0].where).toEqual({ id: 'c1', patient: activePatient('u1', 'cuidadora') })
  expect(db.appointment.create).not.toHaveBeenCalled()
  expect(db.appointment.update).not.toHaveBeenCalled()
})

it.each([
  [{ ...fields, date: '2027-02-30' }],
  [{ ...fields, time: '25:00' }],
  [{ ...fields, specialty: 'x'.repeat(81) }],
  [{ ...fields, notes: 10 }],
])('recusa %j', async (body) => {
  expect((await post({ patientId: 'p1', ...body })).status).toBe(400)
  expect((await put(body)).status).toBe(400)
  expect(db.appointment.create).not.toHaveBeenCalled()
  expect(db.appointment.update).not.toHaveBeenCalled()
})

it('cancelar guarda como estava antes e quem cancelou', async () => {
  expect((await put({ status: 'cancelada' })).status).toBe(200)
  const { data } = db.appointment.update.mock.calls[0][0]
  expect(data.status).toBe('cancelada')
  expect(data.events.create).toEqual({
    date: '2027-01-10', time: '14:00', specialty: 'Neurologia', professional: null, place: null, notes: null,
    status: 'agendada', action: 'cancelada', authorId: 'u1',
  })
})

it('a segunda pessoa a tocar no mesmo botão é avisada e nada é gravado', async () => {
  db.appointment.findFirst.mockResolvedValue({ ...current, status: 'realizada' })
  expect((await put({ status: 'realizada' })).status).toBe(409)
  expect(db.appointment.update).not.toHaveBeenCalled()
})

it('recusa situação que não existe', async () => {
  expect((await put({ status: 'apagada' })).status).toBe(400)
})
