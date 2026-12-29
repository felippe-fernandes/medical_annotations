/**
 * @jest-environment node
 */
import { GET } from '../route'
import { prisma } from '@/lib/prisma'

jest.mock('@/lib/prisma')

const stats = async (query: string) => {
  ;(prisma.patient.count as jest.Mock).mockResolvedValue(0)
  ;(prisma.dailyNote.count as jest.Mock).mockResolvedValue(0)
  ;(prisma.hourlyNote.count as jest.Mock).mockResolvedValue(0)
  ;(prisma.dailyNote.findMany as jest.Mock).mockResolvedValue([])
  ;(prisma.patient.findMany as jest.Mock).mockResolvedValue([])
  ;(prisma.dailyNote.groupBy as jest.Mock).mockResolvedValue([])
  return GET(new Request(`http://localhost/api/dashboard/stats?${query}`))
}

const dataFilters = () =>
  (prisma.dailyNote.count as jest.Mock).mock.calls.map(([args]) => args.where.data).filter(Boolean)

describe('/api/dashboard/stats', () => {
  beforeEach(() => jest.clearAllMocks())

  it('counts the whole first and last day, and "today" as the viewer sees it', async () => {
    const response = await stats('startDate=2026-03-01&endDate=2026-03-10&today=2026-03-10')

    expect(response.status).toBe(200)
    expect(dataFilters()).toEqual([
      { gte: new Date('2026-03-01T00:00:00.000Z'), lte: new Date('2026-03-10T23:59:59.999Z') },
      { gte: new Date('2026-03-10T00:00:00.000Z'), lte: new Date('2026-03-10T23:59:59.999Z') },
    ])
  })

  it('defaults to the last 30 days', async () => {
    await stats('endDate=2026-03-31&today=2026-03-31')

    expect(dataFilters()[0].gte).toEqual(new Date('2026-03-02T00:00:00.000Z'))
  })

  it('rejects an invalid date', async () => {
    expect((await stats('startDate=2026-03-01T03:00:00.000Z')).status).toBe(400)
  })
})
