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

describe('PUT /api/notes/[id] não grava por cima do que mudou', () => {
  const loaded = '2026-03-10T15:00:00.000Z'
  const current = {
    id: 'n1', data: new Date('2026-03-10T12:00:00Z'), deletedAt: null, updatedAt: new Date('2026-03-10T16:00:00Z'),
    horaDormiu: null, horaAcordou: null, humor: null, detalhesExtras: 'da outra pessoa', tags: [],
    patient: { userId: 'test-user-id' },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    db.dailyNote.findUnique.mockResolvedValue(current)
    // O Prisma responde P2025 quando o filtro da atualização não encontra a linha.
    db.dailyNote.update.mockRejectedValue(Object.assign(new Error('not found'), { code: 'P2025' }))
  })

  it('só atualiza a versão que a pessoa abriu', async () => {
    db.dailyNote.update.mockResolvedValue({ id: 'n1' })
    await put({ detalhesExtras: 'meu', versao: loaded })
    expect(db.dailyNote.update.mock.calls[0][0].where).toEqual({ id: 'n1', updatedAt: new Date(loaded) })
  })

  it('responde 409 com o que está salvo quando mudou', async () => {
    const response = await put({ data: '2026-03-10', detalhesExtras: 'meu', versao: loaded })

    expect(response.status).toBe(409)
    expect((await response.json()).atual).toMatchObject({ detalhesExtras: 'da outra pessoa' })
  })

  it('repetir uma gravação que já entrou não é conflito', async () => {
    const response = await put({
      data: '2026-03-10', horaDormiu: null, horaAcordou: null, humor: null, detalhesExtras: 'da outra pessoa', tags: [], versao: loaded,
    })

    expect(response.status).toBe(200)
  })

  it('recusa uma versão que não é data', async () => {
    expect((await put({ versao: 'ontem' })).status).toBe(400)
    expect(db.dailyNote.update).not.toHaveBeenCalled()
  })
})
