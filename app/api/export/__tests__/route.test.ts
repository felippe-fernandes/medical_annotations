/**
 * @jest-environment node
 */
import { GET } from '../route'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>

const signedInAs = (user: { id: string } | null) =>
  (createClient as jest.Mock).mockResolvedValue({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user }, error: null }) },
  })

describe('/api/export', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    db.patient.findMany.mockResolvedValue([])
    db.auditLog.findMany.mockResolvedValue([])
  })

  it('exige login', async () => {
    signedInAs(null)
    expect((await GET()).status).toBe(401)
    expect(db.patient.findMany).not.toHaveBeenCalled()
  })

  it('lê só o que é do usuário, registra a exportação e não deixa cachear', async () => {
    signedInAs({ id: 'u1' })
    const response = await GET()

    expect(response.status).toBe(200)
    expect(db.patient.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })
    expect(db.auditLog.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: { userId: 'u1', action: 'export', entity: 'account', entityId: 'u1' },
    })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it('responde 500 quando o banco falha', async () => {
    signedInAs({ id: 'u1' })
    db.patient.findMany.mockRejectedValue(new Error('falha'))
    expect((await GET()).status).toBe(500)
  })
})
