/**
 * @jest-environment node
 */
import { linkInvites } from '@/lib/db/invites'
import { prisma } from '@/lib/prisma'

const db = prisma as unknown as { user: { findUnique: jest.Mock }; patientMember: { updateMany: jest.Mock } }

describe('convites pendentes', () => {
  beforeEach(() => jest.clearAllMocks())

  it('liga à conta só os convites ativos e sem dono para o e-mail confirmado', async () => {
    db.user.findUnique.mockResolvedValue({ email: 'Ana@Exemplo.test', emailVerified: true })

    await linkInvites('ana')

    expect(db.patientMember.updateMany).toHaveBeenCalledWith({
      where: { email: 'ana@exemplo.test', userId: null, removedAt: null },
      data: { userId: 'ana', acceptedAt: expect.any(Date) },
    })
  })

  it.each([
    ['e-mail não confirmado', { email: 'ana@exemplo.test', emailVerified: false }],
    ['conta inexistente', null],
  ])('não liga nada com %s', async (_, user) => {
    db.user.findUnique.mockResolvedValue(user)

    await linkInvites('ana')

    expect(db.patientMember.updateMany).not.toHaveBeenCalled()
  })
})
