/**
 * @jest-environment node
 */
import { DELETE, POST } from '../route'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>

const signedInAs = (user: { id: string } | null) =>
  (createClient as jest.Mock).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user }, error: null }) },
  })

const params = (entity: string) => ({ params: Promise.resolve({ entity, id: 'x' }) })
const purge = (body: object) =>
  new Request('http://localhost/api/trash/patients/x', { method: 'DELETE', body: JSON.stringify(body) })

describe('/api/trash/[entity]/[id]', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    signedInAs({ id: 'u1' })
    db.patient.findFirst.mockResolvedValue({ id: 'x' })
    db.patient.update.mockResolvedValue({ id: 'x' })
    db.patient.delete.mockResolvedValue({ id: 'x' })
  })

  it('exige login', async () => {
    signedInAs(null)
    expect((await POST(new Request('http://localhost'), params('patients'))).status).toBe(401)
    expect((await DELETE(purge({ confirmacao: 'EXCLUIR' }), params('patients'))).status).toBe(401)
    expect(db.patient.delete).not.toHaveBeenCalled()
  })

  it('não apaga sem a palavra de confirmação', async () => {
    for (const body of [{}, { confirmacao: 'excluir' }]) {
      expect((await DELETE(purge(body), params('patients'))).status).toBe(400)
    }
    expect(db.patient.delete).not.toHaveBeenCalled()
  })

  it('apaga com a confirmação e restaura', async () => {
    expect((await DELETE(purge({ confirmacao: 'EXCLUIR' }), params('patients'))).status).toBe(200)
    expect((await POST(new Request('http://localhost'), params('patients'))).status).toBe(200)
  })

  it('responde 404 para tipo desconhecido', async () => {
    expect((await POST(new Request('http://localhost'), params('users'))).status).toBe(404)
  })

  it('responde 500 sem detalhe quando o banco falha', async () => {
    db.patient.findFirst.mockRejectedValue(new Error('detalhe interno'))
    const response = await POST(new Request('http://localhost'), params('patients'))
    expect(response.status).toBe(500)
    expect((await response.json()).error).toBe('Erro ao processar o item')
  })
})
