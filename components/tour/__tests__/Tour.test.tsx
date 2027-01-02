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

const textOf = (viewOnly: boolean, seen: number) => stepsFor(viewOnly, seen).map((s) => `${s.title} ${s.text}`).join(' ')
const novidades = [/registros do dia/i, /consultas/i, /exames/i, /link para o médico/i, /antes de acabar/i, /Exportar remédios/, /claro ou escuro/i]

it('a primeira vez cabe em 7 passos e fala de todas as novidades', () => {
  expect(stepsFor(false, 0).length).toBeLessThanOrEqual(7)
  for (const novidade of novidades) expect(textOf(false, 0)).toMatch(novidade)
})

it('quem viu o tour de 5 passos recebe só os agrupados com novidade, sem boas-vindas', () => {
  expect(stepsFor(false, 6).map((s) => s.title)).toEqual(['Início', 'Pacientes', 'Resumo com destaque', 'Remédios', 'Mais'])
  for (const novidade of novidades) expect(textOf(false, 6)).toMatch(novidade)
  expect(stepsFor(false, TOUR_VERSION)).toEqual([])
})

it('quem só vê não ouve falar de anotar nem de gerar link', () => {
  expect(textOf(true, 0)).not.toMatch(/anotação de hoje|link para o médico/i)
  expect(stepsFor(true, 0).map((s) => s.title)).not.toContain('Anotar o dia')
})

it('só o dono recebe o passo do Ambiente, e a primeira vez dele ainda cabe em 7', () => {
  const titles = (seen: number, owner: boolean) => stepsFor(false, seen, undefined, owner).map((s) => s.title)
  expect(titles(0, false)).not.toContain('Ambiente')
  expect(titles(0, true)).toContain('Ambiente')
  expect(titles(0, true).length).toBeLessThanOrEqual(7)
  expect(titles(8, true)).toEqual(['Resumo com destaque'])
  expect(titles(7, false)).toEqual(['Resumo com destaque'])
})

it('o destaque do resumo é passo novo para quem já viu, e vai dentro de Pacientes na primeira vez', () => {
  expect(stepsFor(false, 8).map((s) => s.title)).toEqual(['Resumo com destaque'])
  expect(stepsFor(false, 0).map((s) => s.title)).not.toContain('Resumo com destaque')
  expect(stepsFor(false, 0).find((s) => s.title === 'Pacientes')?.text).toContain('o que destacar')
  // Quem só vê não gera resumo.
  expect(stepsFor(true, 8)).toEqual([])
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
