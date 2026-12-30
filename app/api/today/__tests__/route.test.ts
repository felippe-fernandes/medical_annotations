/**
 * @jest-environment node
 */
import { GET } from '../route'
import { getUser } from '@/lib/auth/session'
import { prisma } from '@/lib/prisma'
import { activePatient } from '@/lib/db/scope'

jest.mock('@/lib/prisma')
jest.mock('@/lib/auth/session', () => ({ getUser: jest.fn() }))

const get = (query: string) => GET(new Request(`http://localhost/api/today?${query}`))
const note = (id: string, data: string) => ({ id, data: new Date(data), humor: 4, horaAcordou: '07:00', horaDormiu: null })

describe('/api/today', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(getUser as jest.Mock).mockResolvedValue({ id: 'u1' })
    ;(prisma.medication.findMany as jest.Mock).mockResolvedValue([])
  })

  it('refuses a visitor without a session', async () => {
    ;(getUser as jest.Mock).mockResolvedValue(null)

    expect((await get('date=2026-03-10')).status).toBe(401)
    expect(prisma.patient.findMany).not.toHaveBeenCalled()
  })

  it.each(['', 'date=ontem', 'date=2026-02-31x'])('refuses "%s"', async (query) => {
    expect((await get(query)).status).toBe(400)
    expect(prisma.patient.findMany).not.toHaveBeenCalled()
  })

  it('lists the seven days ending on the device day, for notes saved at noon or at midnight', async () => {
    ;(prisma.patient.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'p1',
        nome: 'Sintético',
        userId: 'u1',
        members: [],
        _count: { members: 0 },
        appointments: [],
        medications: [],
        records: [],
        quickTypes: [],
        dailyNotes: [note('hoje', '2026-03-10T12:00:00.000Z'), note('antiga', '2026-03-04T00:00:00.000Z')],
      },
    ])

    const { patients } = await (await get('date=2026-03-10')).json()

    expect(patients[0].todayNote.id).toBe('hoje')
    expect(patients[0].week.map((day: { date: string }) => day.date)).toEqual([
      '2026-03-10', '2026-03-09', '2026-03-08', '2026-03-07', '2026-03-06', '2026-03-05', '2026-03-04',
    ])
    expect(patients[0].week[6].note.id).toBe('antiga')
    expect(patients[0].week[1].note).toBeNull()
  })

  it('asks only for the own, not deleted records of those days', async () => {
    ;(prisma.patient.findMany as jest.Mock).mockResolvedValue([])

    await get('date=2026-03-10')

    const [{ where, select }] = (prisma.patient.findMany as jest.Mock).mock.calls[0]
    expect(where).toEqual(activePatient('u1', 'parente'))
    expect(select.dailyNotes.where).toEqual({
      deletedAt: null,
      data: { gte: new Date('2026-03-04T00:00:00.000Z'), lte: new Date('2026-03-10T23:59:59.999Z') },
    })
    expect(select.medications.where).toEqual({ deletedAt: null, ativo: true })
    // Só a próxima marcada, de hoje em diante.
    expect(select.appointments).toMatchObject({ where: { status: 'agendada', date: { gte: '2026-03-10' } }, take: 1 })
  })

  it('diz quem só pode ver, sem mandar o dono nem os vínculos para o navegador', async () => {
    const shared = (nivel: string) => ({
      id: nivel, nome: 'Sintético', userId: 'dona', medications: [], dailyNotes: [], _count: { members: 1 }, appointments: [],
      records: [], quickTypes: [],
      members: [{ userId: 'u1', nivel, removedAt: null }],
    })
    ;(prisma.patient.findMany as jest.Mock).mockResolvedValue([shared('parente'), shared('cuidadora')])

    const { patients } = await (await get('date=2026-03-10')).json()

    expect(patients.map((p: { podeAnotar: boolean }) => p.podeAnotar)).toEqual([false, true])
    expect(patients[0].compartilhado).toBe('recebido')
    expect(patients[0].nextAppointment).toBeNull()
    expect(Object.keys(patients[0]).sort()).toEqual(['compartilhado', 'doses', 'id', 'lowStock', 'medications', 'nextAppointment', 'nome', 'podeAnotar', 'quickTypes', 'records', 'todayNote', 'week'])
  })
})
