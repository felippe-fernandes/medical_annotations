import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AISummaryDialog } from '../AiSummaryDialog'

// Os dois pacotes são só ESM; aqui interessa o que o diálogo faz, não o markdown.
jest.mock('react-markdown', () => ({ __esModule: true, default: ({ children }: { children: string }) => children }))
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => null }))

const notes = [{ day: '2026-03-10', tags: ['Ansiedade'] }]
let bodies: unknown[]

const open = (reply: { ok: boolean; body: unknown }, list = notes) => {
  bodies = []
  global.fetch = jest.fn(async (_url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(init!.body as string))
    return { ok: reply.ok, status: reply.ok ? 200 : 500, json: async () => reply.body }
  }) as unknown as typeof fetch
  render(<AISummaryDialog patientId="p1" patientName="Sintético" notes={list} onClose={() => {}} />)
}
const generate = () => userEvent.click(screen.getByRole('button', { name: 'Gerar resumo' }))

it('pede o resumo de tudo, como antes, e avisa para conferir', async () => {
  open({ ok: true, body: { resumo: 'texto do resumo', notesCount: 1 } })

  await generate()

  expect(bodies).toEqual([{ patientId: 'p1', startDate: null, endDate: null, tags: null, focus: '' }])
  expect(screen.getByText('texto do resumo')).toBeInTheDocument()
  expect(screen.getByText('Feito por IA com base em 1 anotação. Confira antes de mostrar ao médico.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Baixar PDF' })).toBeInTheDocument()
})

it('a sugestão preenche o campo, que continua editável e vai no pedido', async () => {
  open({ ok: true, body: { resumo: 'texto do resumo', notesCount: 1 } })
  const field = screen.getByRole('textbox', { name: /O que você quer destacar/ })

  await userEvent.click(screen.getByRole('radio', { name: 'Convulsões' }))
  expect(field).toHaveValue('Convulsões')
  await userEvent.type(field, ' à noite')
  await generate()

  expect(bodies).toEqual([expect.objectContaining({ focus: 'Convulsões à noite' })])
})

it('não deixa gerar um período sem anotação, e explica', async () => {
  open({ ok: true, body: {} })

  await userEvent.click(screen.getByRole('radio', { name: '7 dias' }))

  expect(screen.getByRole('button', { name: 'Gerar resumo' })).toBeDisabled()
  expect(screen.getByText(/Nenhuma anotação nesse filtro/)).toBeInTheDocument()
})

it('mostra o que o servidor disse quando falha, com nova tentativa', async () => {
  open({ ok: false, body: { error: 'A IA está ocupada. Tente em um minuto.' } })

  await generate()

  expect(screen.getByRole('alert')).toHaveTextContent('A IA está ocupada. Tente em um minuto.')
  expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled()
})
