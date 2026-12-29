/**
 * @jest-environment node
 */
import { POST } from '../route'
import { sendEmail } from '@/lib/auth/email'
import { getUser } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'

jest.mock('@/lib/prisma')
jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/auth/email', () => ({ sendEmail: jest.fn() }))

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>
const invite = (body: object) =>
  POST(new Request('https://app.exemplo.test/api/patients/p1/members', { method: 'POST', body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: 'p1' }),
  })

describe('convidar', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1', email: 'dona@exemplo.test', name: 'Marta' })
    db.patient.findFirst.mockResolvedValue({ id: 'p1', userId: 'u0', nome: 'Nome Sigiloso' })
    db.user.findUnique.mockImplementation(async ({ where }) =>
      where.id === 'u0' ? { email: 'criadora@exemplo.test' } : null
    )
    db.patientMember.findUnique.mockResolvedValue(null)
    db.patientMember.upsert.mockResolvedValue({ id: 'm1' })
    db.auditLog.count = jest.fn().mockResolvedValue(0)
  })

  it('grava o e-mail em minúsculas e manda um aviso sem o nome do paciente', async () => {
    const response = await invite({ email: ' Ana@Exemplo.test ', nivel: 'parente' })

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id: 'm1', emailEnviado: true })
    expect(db.patientMember.upsert.mock.calls[0][0].create).toEqual({
      patientId: 'p1', email: 'ana@exemplo.test', nivel: 'parente', invitedById: 'u1',
    })
    const [{ to, subject, text }] = (sendEmail as jest.Mock).mock.calls[0]
    expect(to).toBe('ana@exemplo.test')
    expect(text).toContain('dona@exemplo.test')
    expect(`${subject} ${text}`).not.toMatch(/Sigiloso|Marta/)
  })

  it('reconvidar quem foi removida zera o vínculo antigo', async () => {
    db.patientMember.findUnique.mockResolvedValue({ id: 'm1', removedAt: new Date() })

    await invite({ email: 'ana@exemplo.test', nivel: 'cuidadora' })

    expect(db.patientMember.upsert.mock.calls[0][0].update).toEqual({
      nivel: 'cuidadora', invitedById: 'u1', userId: null, acceptedAt: null, removedAt: null,
    })
  })

  it('avisa quando o convite ficou salvo mas o e-mail não saiu', async () => {
    ;(sendEmail as jest.Mock).mockRejectedValueOnce(new Error('Resend respondeu 500'))

    const response = await invite({ email: 'ana@exemplo.test', nivel: 'parente' })

    expect(response.status).toBe(201)
    expect((await response.json()).emailEnviado).toBe(false)
  })

  const refused = async (body: object, status: number) => {
    expect((await invite(body)).status).toBe(status)
    expect(db.patientMember.upsert).not.toHaveBeenCalled()
    expect(sendEmail).not.toHaveBeenCalled()
  }

  it.each([
    ['e-mail torto', { email: 'ana', nivel: 'parente' }, 400],
    ['nível inventado', { email: 'ana@exemplo.test', nivel: 'dona' }, 400],
    ['o próprio e-mail', { email: 'DONA@exemplo.test', nivel: 'admin' }, 409],
    ['o e-mail de quem criou', { email: 'criadora@exemplo.test', nivel: 'parente' }, 409],
  ])('recusa %s', async (_, body, status) => {
    await refused(body, status)
  })

  it('recusa quem não é admin do paciente', async () => {
    db.patient.findFirst.mockResolvedValue(null)

    await refused({ email: 'ana@exemplo.test', nivel: 'parente' }, 404)
  })

  it('recusa quem já tem acesso', async () => {
    db.patientMember.findUnique.mockResolvedValue({ id: 'm1', removedAt: null })

    await refused({ email: 'ana@exemplo.test', nivel: 'admin' }, 409)
  })

  it('para depois de 20 convites no dia', async () => {
    db.auditLog.count.mockResolvedValue(20)

    await refused({ email: 'ana@exemplo.test', nivel: 'parente' }, 429)
  })
})
