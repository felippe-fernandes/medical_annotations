/**
 * @jest-environment node
 */
import { getUser } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { PUT } from '../route'

jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))
jest.mock('@/lib/observability/server', () => ({ captureError: jest.fn() }))
jest.mock('@/lib/prisma', () => ({ prisma: { userPreference: { upsert: jest.fn() } } }))

const session = getUser as jest.Mock
const upsert = (prisma.userPreference as unknown as { upsert: jest.Mock }).upsert
const put = (body: string) => PUT(new Request('http://localhost/api/preferences', { method: 'PUT', body }))

beforeEach(() => {
  jest.clearAllMocks()
  session.mockResolvedValue({ id: 'u1' })
})

it('guarda o tema só para quem está logado', async () => {
  const response = await put(JSON.stringify({ theme: 'dark', userId: 'outra' }))
  expect(response.status).toBe(200)
  expect(upsert).toHaveBeenCalledWith({
    where: { userId: 'u1' },
    create: { userId: 'u1', theme: 'dark' },
    update: { theme: 'dark' },
  })
})

it.each(['{"theme":"roxo"}', '{}', 'isto não é json'])('recusa %s', async (body) => {
  expect((await put(body)).status).toBe(400)
  expect(upsert).not.toHaveBeenCalled()
})

it('sem sessão não grava', async () => {
  session.mockResolvedValue(null)
  expect((await put('{"theme":"dark"}')).status).toBe(401)
  expect(upsert).not.toHaveBeenCalled()
})

it('diz quando não deu para guardar', async () => {
  upsert.mockRejectedValue(new Error('banco fora'))
  expect((await put('{"theme":"light"}')).status).toBe(500)
})
