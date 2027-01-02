/**
 * @jest-environment node
 */
import { listTrash, purgeFromTrash, restoreFromTrash } from '@/lib/db/trash'
import { prisma } from '@/lib/prisma'
import { activePatient, anyPatient } from '@/lib/db/scope'
import { removeFile } from '@/lib/storage/r2'

jest.mock('@/lib/storage/r2', () => ({ removeFile: jest.fn() }))

const db = prisma as unknown as Record<string, Record<string, jest.Mock>>
const deletedAt = new Date('2026-12-01T12:00:00.000Z')

describe('lixeira', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('antes de apagar um paciente de vez, apaga os arquivos dos exames; se o bucket falhar, nada some', async () => {
    db.patient.findFirst.mockResolvedValue({ id: 'x' })
    db.exam.findMany.mockResolvedValue([{ fileKey: 'x/a.pdf' }, { fileKey: 'x/b.jpg' }])
    jest.mocked(removeFile).mockRejectedValueOnce(new Error('R2 DELETE 500'))

    await expect(purgeFromTrash('u1', 'patients', 'x')).rejects.toThrow('R2')
    expect(db.patient.delete).not.toHaveBeenCalled()

    db.patient.delete.mockResolvedValue({ id: 'x' })
    expect(await purgeFromTrash('u1', 'patients', 'x')).toBe('ok')
    expect(jest.mocked(removeFile).mock.calls.slice(1)).toEqual([['x/a.pdf'], ['x/b.jpg']])
  })

  it('lista os itens do usuário, o mais recente primeiro, com o que vai junto', async () => {
    db.patient.findMany.mockResolvedValue([
      { id: 'p1', nome: 'Sintético', deletedAt, _count: { dailyNotes: 2, medications: 1 } },
    ])
    db.dailyNote.findMany.mockResolvedValue([
      { id: 'n1', data: deletedAt, deletedAt: new Date('2026-12-03'), patient: { nome: 'A' }, _count: { hourlyNotes: 1 } },
    ])
    db.hourlyNote.findMany.mockResolvedValue([
      { id: 'h1', hora: '08:00', deletedAt: new Date('2026-12-02'), dailyNote: { data: deletedAt, patient: { nome: 'A' } } },
    ])
    db.medication.findMany.mockResolvedValue([
      { id: 'm1', nome: 'Remédio', deletedAt: new Date('2026-11-01'), patient: { nome: 'A' } },
    ])

    const items = await listTrash('u1')

    expect(items.map((item) => item.id)).toEqual(['n1', 'h1', 'p1', 'm1'])
    expect(items[2].detail).toBe('Junto: 2 anotações e 1 medicamento')
    expect(db.patient.findMany.mock.calls[0][0].where).toEqual({ ...anyPatient('u1', 'admin'), deletedAt: { not: null } })
    expect(db.medication.findMany.mock.calls[0][0].where.patient).toEqual(activePatient('u1', 'admin'))
  })

  it.each(['patients', 'notes', 'hourly', 'medications'] as const)(
    'não restaura nem apaga %s que não está na lixeira do usuário',
    async (kind) => {
      for (const model of ['patient', 'dailyNote', 'hourlyNote', 'medication']) {
        db[model].findFirst.mockResolvedValue(null)
      }

      expect(await restoreFromTrash('u1', kind, 'x')).toBe('not_found')
      expect(await purgeFromTrash('u1', kind, 'x')).toBe('not_found')
      expect(db.auditLog.create).not.toHaveBeenCalled()
    }
  )

  it.each([
    ['patients', 'patient', 'patient'],
    ['notes', 'dailyNote', 'daily_note'],
    ['hourly', 'hourlyNote', 'hourly_note'],
    ['medications', 'medication', 'medication'],
  ] as const)('apaga %s só se ainda estiver excluído, e audita', async (kind, model, entity) => {
    db[model].findFirst.mockResolvedValue({ id: 'x' })
    db[model].delete.mockResolvedValue({ id: 'x' })
    db.exam.findMany.mockResolvedValue([])

    expect(await purgeFromTrash('u1', kind, 'x')).toBe('ok')
    expect(db[model].delete).toHaveBeenCalledWith({ where: { id: 'x', deletedAt: { not: null } } })
    expect(db.auditLog.create).toHaveBeenCalledWith({
      data: { userId: 'u1', action: 'purge', entity, entityId: 'x' },
    })
  })

  it.each(['patients', 'notes', 'hourly', 'medications'] as const)(
    'não apaga de vez %s para quem é admin mas não criou o paciente',
    async (kind) => {
      for (const model of ['dailyNote', 'hourlyNote', 'medication']) db[model].findFirst.mockResolvedValue({ id: 'x' })
      // Para pacientes, a primeira busca é a da lixeira (o admin vê) e a segunda é a do criador.
      db.patient.findFirst.mockReset()
      if (kind === 'patients') db.patient.findFirst.mockResolvedValueOnce({ id: 'x' })
      db.patient.findFirst.mockResolvedValue(null)

      expect(await purgeFromTrash('u2', kind, 'x')).toBe('forbidden')
      expect(db.patient.findFirst.mock.calls.at(-1)?.[0].where).toMatchObject({ userId: 'u2' })
      for (const model of ['patient', 'dailyNote', 'hourlyNote', 'medication']) {
        expect(db[model].delete).not.toHaveBeenCalled()
      }
      expect(db.auditLog.create).not.toHaveBeenCalled()
    }
  )

  it('não restaura uma anotação por cima de outra do mesmo dia', async () => {
    db.dailyNote.findFirst
      .mockResolvedValueOnce({ id: 'n1', patientId: 'p1', data: deletedAt })
      .mockResolvedValueOnce({ id: 'n2' })

    expect(await restoreFromTrash('u1', 'notes', 'n1')).toBe('conflict')
    expect(db.dailyNote.update).not.toHaveBeenCalled()
  })

  it('restaura a anotação quando o dia está livre', async () => {
    db.dailyNote.findFirst
      .mockResolvedValueOnce({ id: 'n1', patientId: 'p1', data: deletedAt })
      .mockResolvedValueOnce(null)
    db.dailyNote.update.mockResolvedValue({ id: 'n1' })

    expect(await restoreFromTrash('u1', 'notes', 'n1')).toBe('ok')
    expect(db.dailyNote.update).toHaveBeenCalledWith({ where: { id: 'n1' }, data: { deletedAt: null } })
  })
})
