import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AnnotateButton } from '../AnnotateButton'

const push = jest.fn()
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

const today = (patients: unknown[]) => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ patients }) })) as unknown as typeof fetch
}
const click = () => {
  render(<AnnotateButton>Anotar</AnnotateButton>)
  fireEvent.click(screen.getByRole('button', { name: 'Anotar' }))
}

describe('AnnotateButton', () => {
  beforeEach(() => push.mockClear())

  it('abre uma anotação nova quando o dia ainda está em branco', async () => {
    today([{ id: 'p1', nome: 'Sintético', todayNote: null }])
    click()
    await waitFor(() => expect(push).toHaveBeenCalledWith('/patients/p1/notes/new'))
  })

  it('abre a de hoje para editar em vez de criar outra', async () => {
    today([{ id: 'p1', nome: 'Sintético', todayNote: { id: 'n1' } }])
    click()
    await waitFor(() => expect(push).toHaveBeenCalledWith('/patients/p1/notes/n1/edit'))
  })

  it('pergunta de quem é quando há mais de um paciente', async () => {
    today([
      { id: 'p1', nome: 'Primeiro', todayNote: null },
      { id: 'p2', nome: 'Segundo', todayNote: { id: 'n2' } },
    ])
    click()
    expect(await screen.findByText('Anotar de quem?')).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Segundo/ }))
    expect(push).toHaveBeenCalledWith('/patients/p2/notes/n2/edit')
  })

  it('manda cadastrar quando ainda não há paciente', async () => {
    today([])
    click()
    await waitFor(() => expect(push).toHaveBeenCalledWith('/patients/new'))
  })
})
