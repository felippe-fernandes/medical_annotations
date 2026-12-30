/**
 * @jest-environment node
 */
import { GET, POST } from '../route'
import { getUser } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { TOUR_VERSION } from '@/lib/tour'

jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))
jest.mock('@/lib/prisma', () => ({ prisma: { tourProgress: { findUnique: jest.fn(), upsert: jest.fn() } } }))

const user = getUser as jest.Mock
const table = prisma.tourProgress as unknown as { findUnique: jest.Mock; upsert: jest.Mock }

beforeEach(() => {
  jest.resetAllMocks()
  user.mockResolvedValue({ id: 'u1' })
})

it('lê e grava só o progresso da própria pessoa', async () => {
  table.findUnique.mockResolvedValue(null)
  expect(await (await GET()).json()).toEqual({ version: 0 })
  expect(table.findUnique).toHaveBeenCalledWith({ where: { userId: 'u1' } })

  await POST()
  expect(table.upsert).toHaveBeenCalledWith({
    where: { userId: 'u1' },
    create: { userId: 'u1', version: TOUR_VERSION },
    update: { version: TOUR_VERSION },
  })
})

it('devolve a versão que a pessoa viu', async () => {
  table.findUnique.mockResolvedValue({ userId: 'u1', version: 1 })
  expect(await (await GET()).json()).toEqual({ version: 1 })
})

it('sem a tabela, o tour não abre sozinho', async () => {
  table.findUnique.mockRejectedValue(new Error('P2021'))
  expect(await (await GET()).json()).toEqual({ version: TOUR_VERSION })
})

it('recusa quem não entrou', async () => {
  user.mockResolvedValue(null)
  expect((await GET()).status).toBe(401)
  expect((await POST()).status).toBe(401)
})
