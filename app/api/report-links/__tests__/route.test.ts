/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { hashToken, manageableLinks } from '@/lib/db/reportLinks'
import { activePatient } from '@/lib/db/scope'
import { prisma } from '@/lib/prisma'
import { DELETE } from '../[id]/route'
import { POST } from '../route'

jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>
const post = (body: object) =>
  POST(new Request('http://localhost/x', { method: 'POST', body: JSON.stringify({ patientId: 'p1', end: '2026-01-10', ...body }) }))
const revoke = () => DELETE(new Request('http://localhost/x', { method: 'DELETE' }), { params: Promise.resolve({ id: 'l1' }) })

beforeEach(() => {
  jest.clearAllMocks()
  ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
  db.patient.findFirst.mockResolvedValue({ id: 'p1' })
  db.reportLink.create.mockImplementation(({ data }) => Promise.resolve({ id: 'l1', ...data }))
  db.reportLink.findFirst.mockResolvedValue({ id: 'l1', revokedAt: null })
  db.reportLink.update.mockResolvedValue({ id: 'l1' })
})

it('guarda só o hash do token, com 7 dias, para quem pode anotar', async () => {
  const response = await post({ createdById: 'outra', tokenHash: 'escolhido' })
  const { token } = await response.json()

  expect(response.status).toBe(201)
  expect(db.patient.findFirst.mock.calls[0][0].where).toEqual({ id: 'p1', ...activePatient('u1', 'cuidadora') })
  const { data } = db.reportLink.create.mock.calls[0][0]
  expect(data).toMatchObject({ patientId: 'p1', createdById: 'u1', tokenHash: hashToken(token), periodStart: null, periodEnd: '2026-01-10' })
  expect(JSON.stringify(data)).not.toContain(token)
  expect(Math.round((data.expiresAt.getTime() - Date.now()) / 86_400_000)).toBe(7)
})

it('não gera para quem não pode anotar, nem com validade fora das opções', async () => {
  expect((await post({ days: 90 })).status).toBe(400)
  db.patient.findFirst.mockResolvedValue(null)
  expect((await post({})).status).toBe(404)
  expect(db.reportLink.create).not.toHaveBeenCalled()
})

it('revoga o que é seu, ou qualquer um sendo admin, e a linha fica', async () => {
  expect((await revoke()).status).toBe(200)

  expect(db.reportLink.findFirst.mock.calls[0][0].where).toEqual({ id: 'l1', ...manageableLinks('u1') })
  expect(db.reportLink.update.mock.calls[0][0].data).toEqual({ revokedAt: expect.any(Date) })
})

it('link fora do alcance da pessoa: nada muda', async () => {
  db.reportLink.findFirst.mockResolvedValue(null)

  expect((await revoke()).status).toBe(404)
  expect(db.reportLink.update).not.toHaveBeenCalled()
})
