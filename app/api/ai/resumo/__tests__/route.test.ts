/**
 * @jest-environment node
 */
import { POST } from '../route'
import { AI_MESSAGES } from '@/lib/ai/errors'
import { prisma } from '@/lib/prisma'
import { captureError } from '@/lib/observability/server'
import Groq from 'groq-sdk'

const mockCreate = jest.fn()

jest.mock('@/lib/prisma')
jest.mock('@/lib/observability/server', () => ({ track: jest.fn(), captureError: jest.fn() }))
jest.mock('groq-sdk', () => {
  class APIConnectionError extends Error {}
  const Fake = jest.fn(() => ({ chat: { completions: { create: mockCreate } } }))
  return { __esModule: true, default: Object.assign(Fake, { APIConnectionError }) }
})

const patient = {
  id: 'p1',
  nome: 'Paciente Sintético',
  dailyNotes: [
    {
      data: new Date('2026-12-20T12:00:00.000Z'),
      horaDormiu: null,
      horaAcordou: null,
      humor: null,
      tags: ['consulta'],
      detalhesExtras: 'febre < 38 e pulso > 90',
      hourlyNotes: [{ hora: '08:00', descricao: 'peso <60kg>' }],
    },
  ],
}

const call = (body: object) =>
  POST(new Request('http://localhost/api/ai/resumo', { method: 'POST', body: JSON.stringify(body) }))

const answer = (content: string, finish_reason = 'stop') => ({
  choices: [{ message: { content }, finish_reason }],
})

describe('/api/ai/resumo', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    process.env.GROQ_API_KEY = 'synthetic-key'
    ;(prisma.patient.findFirst as jest.Mock).mockResolvedValue(patient)
    ;(prisma.appointment.findMany as jest.Mock).mockResolvedValue([])
    ;(prisma.quickRecord.findMany as jest.Mock).mockResolvedValue([])
    ;(prisma.medication.findMany as jest.Mock).mockResolvedValue([])
    ;(prisma.patient.update as jest.Mock).mockResolvedValue({})
    mockCreate.mockResolvedValue(answer('## Relatório sintético'))
  })

  const noteFilter = () =>
    (prisma.patient.findFirst as jest.Mock).mock.calls[0][0].include.dailyNotes.where

  it('includes both the first and the last day of the period', async () => {
    await call({ patientId: 'p1', startDate: '2026-12-01', endDate: '2026-12-20' })

    const { gte, lte } = noteFilter().data
    const lastDayNote = new Date('2026-12-20T12:00:00.000Z')
    const firstDayNote = new Date('2026-12-01T12:00:00.000Z')
    expect(firstDayNote >= gte && firstDayNote <= lte).toBe(true)
    expect(lastDayNote >= gte && lastDayNote <= lte).toBe(true)
    expect(new Date('2026-12-21T00:00:00.000Z') <= lte).toBe(false)
  })

  it('applies a period with only one end', async () => {
    await call({ patientId: 'p1', endDate: '2026-12-20' })

    expect(noteFilter().data.gte).toBeUndefined()
    expect(noteFilter().data.lte).toEqual(new Date('2026-12-20T23:59:59.999Z'))
  })

  it('rejects an invalid date without calling the AI', async () => {
    const response = await call({ patientId: 'p1', startDate: '20/12/2026' })

    expect(response.status).toBe(400)
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it('sends the text exactly as written, keeping < and >, to the current model', async () => {
    const response = await call({ patientId: 'p1' })

    expect(response.status).toBe(200)
    const request = mockCreate.mock.calls[0][0]
    expect(request.model).toBe('openai/gpt-oss-120b')
    expect(request.messages[1].content).toContain('febre < 38 e pulso > 90')
    expect(request.messages[1].content).toContain('peso <60kg>')
  })

  it.each([
    [413, 413, AI_MESSAGES.tooLarge],
    [429, 429, AI_MESSAGES.rateLimit],
    [404, 503, AI_MESSAGES.unavailable],
    [401, 503, AI_MESSAGES.unavailable],
    [500, 502, AI_MESSAGES.unknown],
  ])('turns a provider %i into an actionable message', async (upstream, status, message) => {
    mockCreate.mockRejectedValue(Object.assign(new Error('synthetic'), { status: upstream }))

    const response = await call({ patientId: 'p1' })

    expect(response.status).toBe(status)
    expect((await response.json()).error).toBe(message)
  })

  const limit = (retryAfter: string) =>
    Object.assign(new Error('synthetic'), { status: 429, headers: { 'retry-after': retryAfter } })

  it('tries once more when the limit passes in seconds', async () => {
    mockCreate.mockRejectedValueOnce(limit('0'))

    const response = await call({ patientId: 'p1' })

    expect(response.status).toBe(200)
    expect(mockCreate).toHaveBeenCalledTimes(2)
    expect(captureError).not.toHaveBeenCalled()
  })

  it('gives up after the second refusal, and reports the model', async () => {
    mockCreate.mockRejectedValue(limit('0'))

    const response = await call({ patientId: 'p1' })

    expect(response.status).toBe(429)
    expect(mockCreate).toHaveBeenCalledTimes(2)
    expect(captureError).toHaveBeenCalledWith(expect.anything(), '/api/ai/resumo', { modelo_ia: 'openai/gpt-oss-120b' })
  })

  it.each([
    ['a long wait', limit('60')],
    ['a request too large', Object.assign(new Error('synthetic'), { status: 413 })],
  ])('does not try again for %s', async (_, error) => {
    mockCreate.mockRejectedValue(error)

    await call({ patientId: 'p1' })

    expect(mockCreate).toHaveBeenCalledTimes(1)
  })

  it('treats a retired model as a configuration problem', async () => {
    mockCreate.mockRejectedValue(
      Object.assign(new Error('synthetic'), { status: 400, error: { error: { code: 'model_decommissioned' } } })
    )

    const response = await call({ patientId: 'p1' })

    expect((await response.json()).error).toBe(AI_MESSAGES.unavailable)
  })

  it('uses the model set in GROQ_MODEL', async () => {
    process.env.GROQ_MODEL = 'modelo-sintetico'

    await call({ patientId: 'p1' })

    expect(mockCreate.mock.calls[0][0].model).toBe('modelo-sintetico')
    delete process.env.GROQ_MODEL
  })

  it('reports a timeout', async () => {
    mockCreate.mockRejectedValue(new (Groq as any).APIConnectionError('timeout'))

    const response = await call({ patientId: 'p1' })

    expect(response.status).toBe(504)
    expect((await response.json()).error).toBe(AI_MESSAGES.timeout)
  })

  it('does not hand out a truncated or empty report', async () => {
    mockCreate.mockResolvedValue(answer('## Relatório pela met', 'length'))
    const truncated = await call({ patientId: 'p1' })
    expect((await truncated.json()).resumo).toBeUndefined()

    mockCreate.mockResolvedValue(answer('   '))
    const empty = await call({ patientId: 'p1' })
    expect(empty.status).toBe(502)
  })

  it('sends the consultations held in the period, without professional or place', async () => {
    ;(prisma.appointment.findMany as jest.Mock).mockResolvedValue([{ date: '2026-12-18', specialty: 'Neurologia', notes: 'retorno' }])

    await call({ patientId: 'p1', startDate: '2026-12-01', endDate: '2026-12-31' })

    expect((prisma.appointment.findMany as jest.Mock).mock.calls[0][0]).toMatchObject({
      where: { patientId: 'p1', status: 'realizada', date: { gte: '2026-12-01', lte: '2026-12-31' } },
      select: { date: true, specialty: true, notes: true },
    })
    expect(mockCreate.mock.calls[0][0].messages[1].content).toContain('CONSULTAS REALIZADAS:\n[{')
  })

  it('says nothing about consultations when there is none', async () => {
    await call({ patientId: 'p1' })

    expect(mockCreate.mock.calls[0][0].messages[1].content).not.toContain('CONSULTAS REALIZADAS:')
  })

  it('sends the quick records of the period, with the values as recorded', async () => {
    ;(prisma.quickRecord.findMany as jest.Mock).mockResolvedValue([
      { type: 'pressao', value: 130, value2: 85, text: null, day: '2026-12-18', time: '08:10', authorId: 'u1' },
    ])

    await call({ patientId: 'p1', startDate: '2026-12-01', endDate: '2026-12-31' })

    expect((prisma.quickRecord.findMany as jest.Mock).mock.calls[0][0].where).toEqual({
      patientId: 'p1', deletedAt: null, day: { gte: '2026-12-01', lte: '2026-12-31' },
    })
    const prompt = mockCreate.mock.calls[0][0].messages[1].content
    expect(prompt).toContain('REGISTROS DO DIA')
    expect(prompt).toContain('08:10 Pressão: 130 por 85 mmHg')
  })

  const asked = () => mockCreate.mock.calls[0][0].messages[1].content as string

  it('makes the focus the main instruction, writes it in the report and keeps it for next time', async () => {
    const response = await call({ patientId: 'p1', focus: '  Convulsões\n**e** sono ' })

    expect(asked()).toContain('DESTAQUE PEDIDO POR QUEM CUIDA')
    expect(asked()).toContain('"Convulsões e sono"')
    expect((await response.json()).resumo).toBe(
      '## Resumo do período\n\n**Paciente:** Paciente Sintético\n\n**Período:** 20/12/2026\n\n**Destaque pedido:** Convulsões e sono\n\n## Relatório sintético'
    )
    expect(prisma.patient.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { summaryFocus: 'Convulsões e sono' } })
  })

  it('without a focus lets the recurring subject lead, and writes no highlight', async () => {
    const response = await call({ patientId: 'p1', startDate: '2026-12-01', endDate: '2026-12-31' })

    expect(asked()).toContain('Nenhum destaque foi pedido')
    const { resumo } = await response.json()
    expect(resumo).toContain('**Período:** 01/12/2026 a 31/12/2026')
    expect(resumo).not.toContain('Destaque pedido')
    expect(prisma.patient.update).not.toHaveBeenCalled()
  })

  it('still hands out the report when the focus cannot be kept', async () => {
    ;(prisma.patient.update as jest.Mock).mockRejectedValue(new Error('synthetic'))

    const response = await call({ patientId: 'p1', focus: 'Sono' })

    expect(response.status).toBe(200)
    expect(captureError).toHaveBeenCalled()
  })

  it('sends the medications in use and the changes made inside the period only', async () => {
    const change = (createdAt: string, valorNovo: string) => ({ campo: 'dosagem', valorAnterior: '5mg', valorNovo, motivo: null, createdAt: new Date(createdAt) })
    ;(prisma.medication.findMany as jest.Mock).mockResolvedValue([
      { nome: 'Remédio Sintético', dosagem: '20mg', frequencia: '2x', observacoes: null, ativo: true,
        // 01h de 01/01 em UTC ainda é 31/12 em Brasília.
        changes: [change('2026-11-10T12:00:00Z', '10mg'), change('2027-01-01T01:00:00Z', '20mg')] },
      { nome: 'Suspenso Sintético', dosagem: '1mg', frequencia: '1x', observacoes: null, ativo: false, changes: [] },
    ])

    await call({ patientId: 'p1', startDate: '2026-12-01', endDate: '2026-12-31' })

    expect(asked()).toContain('"data":"2026-12-31","remedio":"Remédio Sintético"')
    expect(asked()).not.toContain('2026-11-10')
    expect(asked()).not.toContain('Suspenso Sintético')
  })

  it('logs counts and the outcome, never the focus or the notes', async () => {
    const log = jest.spyOn(console, 'info').mockImplementation(() => {})

    await call({ patientId: 'p1', focus: 'Convulsões' })

    expect(log.mock.calls.flat()).toEqual(['[resumo] foco=sim anotacoes=1 consultas=0 registros=0 mudancas=0 resultado=ok'])
    log.mockRestore()
  })
})
