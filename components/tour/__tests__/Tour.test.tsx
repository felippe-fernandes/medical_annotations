import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Tour, TOUR_EVENT } from '../Tour'
import { stepsFor, TOUR_VERSION, type TourStep } from '@/lib/tour'

jest.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }))

let posts: number
const serve = (version: number) => {
  posts = 0
  global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') posts += 1
    return { ok: true, json: async () => ({ version }) }
  }) as unknown as typeof fetch
}

const next = () => userEvent.click(screen.getByRole('button', { name: 'Próximo' }))

it('abre na primeira vez, anda e guarda ao concluir', async () => {
  serve(0)
  render(<Tour />)
  const total = stepsFor(false, 0).length

  expect(await screen.findByText(`Passo 1 de ${total}`)).toBeInTheDocument()
  // O número do texto é o mesmo do contador.
  expect(screen.getByText(new RegExp(`São ${total} passos rápidos`))).toBeInTheDocument()
  for (let i = 1; i < total; i++) await next()
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(posts).toBe(1)
})

it('quem viu o tour antigo vê só o que entrou depois', async () => {
  serve(1)
  render(<Tour />)

  expect(await screen.findByText(`Passo 1 de ${stepsFor(false, 1).length}`)).toBeInTheDocument()
  expect(screen.queryByText('Boas-vindas')).not.toBeInTheDocument()
  expect(screen.getByRole('dialog')).toHaveTextContent(stepsFor(false, 1)[0].text)
})

it('não abre para quem está em dia, mas abre inteiro quando a pessoa pede', async () => {
  serve(TOUR_VERSION)
  render(<Tour />)
  await waitFor(() => expect(global.fetch).toHaveBeenCalled())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  act(() => {
    window.dispatchEvent(new Event(TOUR_EVENT))
  })
  expect(screen.getByText(`Passo 1 de ${stepsFor(false, 0).length}`)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Pular o tour' }))

  expect(posts).toBe(1)
})

it('cada novidade tem o seu passo, e quem viu o tour anterior recebe só elas, sem boas-vindas', () => {
  const novidades = ['Registros do dia', 'Consultas', 'Exames', 'Link para o médico', 'Remédio acabando', 'Exportar remédios', 'Claro ou escuro']
  expect(stepsFor(false, 6).map((s) => s.title)).toEqual(novidades)
  // Quem só vê não gera link.
  expect(stepsFor(true, 6).map((s) => s.title)).toEqual(novidades.filter((title) => title !== 'Link para o médico'))
  expect(stepsFor(false, TOUR_VERSION)).toEqual([])
})

it('a lista de passos decide o que cada pessoa recebe', () => {
  const places: TourStep[] = [
    { since: 1, writes: true, target: 'anotar', title: 'A', text: '' },
    { since: 3, target: '/patients', title: 'B', text: '' },
  ]
  expect(stepsFor(false, 0, places).map((s) => s.title)).toEqual(['Boas-vindas', 'A', 'B'])
  expect(stepsFor(false, 1, places).map((s) => s.title)).toEqual(['B'])
  expect(stepsFor(true, 0, places).map((s) => s.title)).toEqual(['Boas-vindas', 'B'])
  expect(stepsFor(false, 3, places)).toEqual([])
})
