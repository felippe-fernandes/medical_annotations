/**
 * @jest-environment node
 */
import { authorNames } from '@/lib/db/authors'
import { prisma } from '@/lib/prisma'

const db = prisma as unknown as { user: { findMany: jest.Mock }; patientMember: { count: jest.Mock } }

describe('nomes do "Anotado por"', () => {
  beforeEach(() => jest.clearAllMocks())

  it('não mostra nada em paciente que só uma pessoa acessa', async () => {
    db.patientMember.count.mockResolvedValue(0)

    expect(await authorNames('p1', ['ana'])).toEqual(new Map())
    expect(db.user.findMany).not.toHaveBeenCalled()
  })

  it('devolve os nomes e deixa de fora quem não informou', async () => {
    db.patientMember.count.mockResolvedValue(1)
    db.user.findMany.mockResolvedValue([{ id: 'ana', name: 'Ana' }, { id: 'bia', name: '' }])

    expect(await authorNames('p1', ['ana', 'bia', null])).toEqual(new Map([['ana', 'Ana']]))
    expect(db.user.findMany.mock.calls[0][0].where).toEqual({ id: { in: ['ana', 'bia'] } })
  })
})
