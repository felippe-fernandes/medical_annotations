/**
 * @jest-environment node
 */
import { hashToken } from '@/lib/db/reportLinks'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { POST } from '../route'

jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>
const post = (token: unknown) => POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ token }) }))
const link = {
  id: 'l1', patientId: 'p1', createdById: 'u1', periodStart: null, periodEnd: '2027-01-01', tags: [], examIds: [],
  expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
}

beforeEach(() => {
  jest.clearAllMocks()
  db.reportLink.findUnique.mockResolvedValue(link)
  db.patient.findFirst.mockResolvedValue({ id: 'p1', nome: 'Paciente Sintético', dataNascimento: null })
  db.auditLog.create.mockResolvedValue({})
  db.dailyNote.findMany.mockResolvedValue([])
  db.appointment.findMany.mockResolvedValue([])
  db.quickRecord.findMany.mockResolvedValue([])
  db.patientMember.count.mockResolvedValue(0)
})

it('procura pelo hash, registra a abertura sem conteúdo', async () => {
  const response = await post('token-sintetico')

  expect(response.status).toBe(200)
  expect(db.reportLink.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: hashToken('token-sintetico') })
  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'cuidadora') })
  expect(db.auditLog.create.mock.calls).toEqual([
    [{ data: { userId: 'sem-conta', action: 'open', entity: 'report_link', entityId: 'l1' } }],
  ])
  const body = await response.json()
  expect(body.report.nome).toBe('Paciente Sintético')
  expect(JSON.stringify(body)).not.toMatch(/u1|createdById|tokenHash/)
})

it.each([
  ['inexistente', null],
  ['vencido', { ...link, expiresAt: new Date(Date.now() - 1000) }],
  ['revogado', { ...link, revokedAt: new Date() }],
])('link %s: mesma recusa, sem ler o paciente nem registrar', async (_, found) => {
  db.reportLink.findUnique.mockResolvedValue(found)

  const response = await post('x')

  expect(response.status).toBe(404)
  expect(await response.json()).toEqual({ error: 'Este link não vale mais.' })
  expect(db.patient.findFirst).not.toHaveBeenCalled()
  expect(db.auditLog.create).not.toHaveBeenCalled()
})

it('paciente na lixeira ou quem criou sem acesso: o link não abre', async () => {
  db.patient.findFirst.mockResolvedValue(null)

  expect((await post('x')).status).toBe(404)
  expect(db.dailyNote.findMany).not.toHaveBeenCalled()
})

it('se não der para registrar a abertura, não entrega o relatório', async () => {
  db.auditLog.create.mockRejectedValue(new Error('banco'))

  expect((await post('x')).status).toBe(500)
  expect(db.dailyNote.findMany).not.toHaveBeenCalled()
})

it('só busca o que é do período e das marcações escolhidas', async () => {
  db.reportLink.findUnique.mockResolvedValue({ ...link, periodStart: '2026-12-26', tags: ['exame'] })
  db.quickRecord.findMany.mockResolvedValue([
    { id: 'r1', type: 'banho', value: null, value2: null, text: null, day: '2026-12-27', time: '08:00', authorId: 'u1' },
  ])

  const body = await (await post('x')).json()

  expect(db.dailyNote.findMany.mock.calls[0][0].where).toEqual({
    patientId: 'p1',
    deletedAt: null,
    data: { gte: new Date('2026-12-26T00:00:00.000Z'), lte: new Date('2027-01-01T23:59:59.999Z') },
    tags: { hasSome: ['exame'] },
  })
  expect(db.quickRecord.findMany.mock.calls[0][0].where.day).toEqual({ gte: '2026-12-26', lte: '2027-01-01' })
  // Nenhuma anotação com a marcação nesse dia, então o registro dele não vai.
  expect(body.report.records).toEqual([])
})
