import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tour, TOUR_EVENT } from '../Tour'

jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }))

let posts: number
const serve = (seen: boolean) => {
  posts = 0
  global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') posts += 1
    return { ok: true, json: async () => ({ seen }) }
  }) as unknown as typeof fetch
}

it('abre na primeira vez, anda e guarda ao concluir', async () => {
  serve(false)
  render(<Tour />)

  expect(await screen.findByText('Passo 1 de 6')).toBeInTheDocument()
  // O número do texto é o mesmo do contador.
  expect(screen.getByText(/São 6 passos rápidos/)).toBeInTheDocument()
  for (let i = 0; i < 5; i++) await userEvent.click(screen.getByRole('button', { name: 'Próximo' }))
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(posts).toBe(1)
})

it('não abre para quem já viu, mas abre quando a pessoa pede', async () => {
  serve(true)
  render(<Tour />)
  await waitFor(() => expect(global.fetch).toHaveBeenCalled())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  act(() => {
    window.dispatchEvent(new Event(TOUR_EVENT))
  })
  await userEvent.click(screen.getByRole('button', { name: 'Pular o tour' }))

  expect(posts).toBe(1)
})
