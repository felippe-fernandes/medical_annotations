import { PUT } from '../route'
import { prisma } from '@/lib/prisma'

const db = prisma as unknown as { dailyNote: { findUnique: jest.Mock; update: jest.Mock } }

const put = (body: object) =>
  PUT(new Request('http://localhost/api/notes/n1', { method: 'PUT', body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: 'n1' }),
  })

describe('PUT /api/notes/[id] guarda o texto como foi digitado', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    db.dailyNote.findUnique.mockResolvedValue({
      id: 'n1', data: new Date('2026-03-10T12:00:00Z'), patient: { userId: 'test-user-id' },
    })
    db.dailyNote.update.mockResolvedValue({ id: 'n1' })
  })

  it.each([
    'glicemia < 120',
    'febre > 38 e saturação < 92',
    '<img src=x onerror=alert(1)> javascript: onclick=',
    '  com espaços nas pontas\ne quebra de linha  ',
    'a'.repeat(12000),
  ])('não altera %#', async (text) => {
    const response = await put({ detalhesExtras: text, tags: ['<120 mg'] })

    expect(response.status).toBe(200)
    expect(db.dailyNote.update.mock.calls[0][0].data).toMatchObject({ detalhesExtras: text, tags: ['<120 mg'] })
  })

  it('apagar o campo grava nulo, como na criação', async () => {
    await put({ detalhesExtras: null })
    expect(db.dailyNote.update.mock.calls[0][0].data.detalhesExtras).toBeNull()
  })
})
