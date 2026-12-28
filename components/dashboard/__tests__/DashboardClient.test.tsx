/**
 * @jest-environment <rootDir>/test/jsdom-sao-paulo.js
 */
import { render, screen } from '@testing-library/react'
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
