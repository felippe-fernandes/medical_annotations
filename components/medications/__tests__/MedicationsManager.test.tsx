import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MedicationsManager } from '../MedicationsManager'

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

const med = {
  id: 'm1', nome: 'Sintético', dosagem: '10mg', frequencia: '1x ao dia', observacoes: null, ativo: true,
  createdAt: '2026-03-01T12:00:00.000Z', changes: [] as unknown[],
}
let calls: string[]

const show = (medications: unknown[]) => {
  calls = []
  global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    return { ok: true, status: 200, json: async () => medications }
  }) as unknown as typeof fetch
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MedicationsManager patientId="p1" />
    </QueryClientProvider>
  )
}

it('todo botão tem nome escrito, e o histórico existe mesmo vazio', async () => {
  show([med])

  await userEvent.click(await screen.findByRole('button', { name: 'Histórico' }))

  expect(screen.getByText('Sem alterações ainda.')).toBeInTheDocument()
  for (const name of ['Editar', 'Desativar', 'Excluir']) {
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  }
})

it('escreve a alteração por extenso e esconde a que não mudou nada', async () => {
  const change = { motivo: null, createdAt: '2026-03-02T12:00:00.000Z' }
  show([
    {
      ...med,
      changes: [
        { ...change, id: 'c1', campo: 'ativo', valorAnterior: 'true', valorNovo: 'false' },
        { ...change, id: 'c2', campo: 'observacoes', valorAnterior: '', valorNovo: '' },
      ],
    },
  ])

  await userEvent.click(await screen.findByRole('button', { name: 'Histórico' }))

  expect(screen.getByText('Situação:').parentElement).toHaveTextContent('Situação: de ativo para desativado')
  expect(screen.queryByText('Observações:')).not.toBeInTheDocument()
})

it('só exclui depois de confirmar no diálogo do app', async () => {
  show([med])
  await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }))

  const dialog = screen.getByRole('alertdialog')
  expect(dialog).toHaveTextContent('Excluir Sintético?')
  expect(calls.filter((c) => c.startsWith('DELETE'))).toEqual([])

  await userEvent.click(within(dialog).getByRole('button', { name: 'Sim, excluir' }))
  expect(calls).toContain('DELETE /api/medications/m1')
})
