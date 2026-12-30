/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { PUT } from '../route'

jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))
jest.mock('@/lib/db/audit', () => ({
  audited: jest.fn((_user: string, _action: string, _entity: string, write: (tx: unknown) => unknown) =>
    write(jest.requireMock('@/lib/prisma').prisma)
  ),
}))
jest.mock('@/lib/prisma', () => ({ prisma: { patient: { findFirst: jest.fn(), update: jest.fn() } } }))

const db = prisma as unknown as { patient: { findFirst: jest.Mock; update: jest.Mock } }
const put = (body: unknown) =>
  PUT(new Request('http://localhost/x', { method: 'PUT', body: JSON.stringify(body) }), { params: Promise.resolve({ id: 'p1' }) })

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.patient.findFirst.mockResolvedValue({ id: 'p1' })
  db.patient.update.mockResolvedValue({ id: 'p1' })
})

it('sem sessão não grava', async () => {
  ;(getUser as jest.Mock).mockResolvedValue(null)
  expect((await put({ alergias: 'x' })).status).toBe(401)
  expect(db.patient.update).not.toHaveBeenCalled()
})

it('grava só os campos de saúde, aparados, e só para administrador', async () => {
  expect((await put({ alergias: ' dipirona ', condicoes: '', nome: 'outro', userId: 'outra', deletedAt: null })).status).toBe(200)
  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'admin') })
  expect(db.patient.update.mock.calls[0][0].data).toEqual({
    alergias: 'dipirona', condicoes: null, medicoReferencia: null, contatoNome: null, contatoRelacao: null, contatoTelefone: null,
  })
})

it('quem não é administrador recebe "não encontrado"', async () => {
  db.patient.findFirst.mockResolvedValue(null)
  expect((await put({ alergias: 'x' })).status).toBe(404)
  expect(db.patient.update).not.toHaveBeenCalled()
})

it.each([[{ alergias: 'x'.repeat(501) }], [{ condicoes: 5 }], [{ contatoTelefone: 'ligar' }], [{ contatoTelefone: '1234' }]])(
  'recusa %j',
  async (body) => {
    expect((await put(body)).status).toBe(400)
    expect(db.patient.update).not.toHaveBeenCalled()
  }
)
