/**
 * @jest-environment <rootDir>/test/jsdom-sao-paulo.js
 */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DashboardClient } from '@/components/dashboard/DashboardClient'

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }) }))

it.each([
  ['nova (meio-dia UTC)', '2026-03-10T12:00:00.000Z'],
  ['já editada antes (meia-noite UTC)', '2026-03-10T00:00:00.000Z'],
])('o painel mostra o dia guardado, anotação %s', async (_name, data) => {
  expect(new Date(data).getTimezoneOffset()).toBe(180)
  global.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      totalPatients: 1, totalNotes: 1, totalHourlyNotes: 0, filteredNotes: 1, todayNotes: 0,
      recentNotes: 1, avgHumor: null, patientsWithNotes: [], dateRange: { startDate: '', endDate: '' },
      latestNotes: [{ id: 'n1', data, humor: null, tags: [], hourlyNotes: [], patient: { id: 'p1', nome: 'Sintético' } }],
    }),
  })) as unknown as typeof fetch

  render(<DashboardClient />)

  expect(await screen.findByText(/^10 de março/)).toBeInTheDocument()
})

const empty = (filteredNotes: number) => ({
  totalPatients: 1, totalNotes: 1, totalHourlyNotes: 0, filteredNotes, todayNotes: 0,
  recentNotes: 1, avgHumor: null, patientsWithNotes: [], latestNotes: [],
})
const reply = (body: unknown) => ({ ok: true, status: 200, json: async () => body })

it.each([
  ['7 dias', 6],
  ['30 dias', 29],
  ['90 dias', 89],
])('"%s" conta esse número de dias, com hoje', async (label, back) => {
  jest.useFakeTimers({ now: new Date('2026-12-28T15:00:00Z'), advanceTimers: true })
  global.fetch = jest.fn(async () => reply(empty(0))) as unknown as typeof fetch
  render(<DashboardClient />)

  if (label !== '30 dias') await userEvent.click(screen.getByRole('radio', { name: label }))

  const first = new Date(Date.parse('2026-12-28T12:00:00Z') - back * 86_400_000).toISOString().slice(0, 10)
  await waitFor(() =>
    expect((global.fetch as jest.Mock).mock.calls.at(-1)[0]).toContain(`startDate=${first}&endDate=2026-12-28`)
  )
  jest.useRealTimers()
})

it('ao trocar o período, avisa que está carregando e não deixa o número antigo passar por novo', async () => {
  const pending: ((value: unknown) => void)[] = []
  global.fetch = jest.fn(() => new Promise((resolve) => pending.push(resolve))) as unknown as typeof fetch
  render(<DashboardClient />)
  pending[0](reply(empty(37)))
  expect(await screen.findByText('37')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('radio', { name: '7 dias' }))

  expect(screen.getByText('Atualizando…')).toBeInTheDocument()
  expect(screen.getByText('37').closest('[aria-busy="true"]')).not.toBeNull()

  // Uma resposta atrasada do período antigo não vale.
  await userEvent.click(screen.getByRole('radio', { name: '90 dias' }))
  pending[2](reply(empty(90)))
  expect(await screen.findByText('90')).toBeInTheDocument()
  pending[1](reply(empty(14)))
  await new Promise((done) => setTimeout(done, 20))

  expect(screen.getByText('90')).toBeInTheDocument()
  expect(screen.queryByText('Atualizando…')).not.toBeInTheDocument()
})
