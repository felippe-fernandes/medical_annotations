/**
 * @jest-environment node
 */
import { updateKeepingVersion } from '@/lib/db/noteHistory'
import { prisma } from '@/lib/prisma'

const db = prisma as unknown as {
  dailyNote: { findUnique: jest.Mock; update: jest.Mock }
  dailyNoteVersion: { create: jest.Mock }
}
const before = {
  id: 'n1', data: new Date('2026-03-10T12:00:00Z'), horaDormiu: null, horaAcordou: '07:00', humor: 4,
  detalhesExtras: 'texto de antes', tags: ['Sono'], createdById: 'ana', updatedById: 'bia',
  updatedAt: new Date('2026-03-10T15:00:00Z'),
}
const save = (data: object) => updateKeepingVersion(prisma, 'caio', { id: 'n1' }, data)

describe('histórico da anotação', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    db.dailyNote.findUnique.mockResolvedValue(before)
    db.dailyNote.update.mockResolvedValue({ id: 'n1' })
  })

  it('guarda o conteúdo anterior, de quem era e quem substituiu', async () => {
    await save({ detalhesExtras: 'texto novo' })

    expect(db.dailyNoteVersion.create).toHaveBeenCalledWith({
      data: {
        dailyNoteId: 'n1', data: before.data, horaDormiu: null, horaAcordou: '07:00', humor: 4,
        detalhesExtras: 'texto de antes', tags: ['Sono'], authorId: 'bia', writtenAt: before.updatedAt,
        replacedById: 'caio',
      },
    })
    expect(db.dailyNote.update.mock.calls[0][0].data.updatedById).toBe('caio')
  })

  it('não cria versão nem troca o autor quando nada mudou', async () => {
    await save({ data: undefined, horaDormiu: null, horaAcordou: '07:00', humor: 4, detalhesExtras: 'texto de antes', tags: ['Sono'] })

    expect(db.dailyNoteVersion.create).not.toHaveBeenCalled()
    expect(db.dailyNote.update.mock.calls[0][0].data).not.toHaveProperty('updatedById')
  })

  it('não guarda nada quando a gravação é recusada', async () => {
    db.dailyNote.update.mockRejectedValue(Object.assign(new Error('not found'), { code: 'P2025' }))

    await expect(save({ detalhesExtras: 'texto novo' })).rejects.toThrow()
    expect(db.dailyNoteVersion.create).not.toHaveBeenCalled()
  })
})
