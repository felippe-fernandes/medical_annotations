import RegisterPage from '@/app/register/page'
import ResetPasswordPage from '@/app/reset-password/page'
import { authClient } from '@/lib/auth/client'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

jest.mock('better-auth/react', () => ({
  createAuthClient: () => ({ signUp: { email: jest.fn() }, resetPassword: jest.fn() }),
}))
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams('token=t'),
}))

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const TOO_SHORT = 'Senha curta demais. Use pelo menos 8 caracteres.'

beforeEach(() => {
  jest.clearAllMocks()
  ;(authClient.signUp.email as unknown as jest.Mock).mockResolvedValue({ error: null })
  ;(authClient.resetPassword as unknown as jest.Mock).mockResolvedValue({ error: null })
})

it('cadastro: 7 caracteres não envia, 8 envia', async () => {
  render(<RegisterPage />)
  expect(screen.getByText('Pelo menos 8 caracteres.')).toBeInTheDocument()
  type('Seu nome', 'Pessoa')
  type('E-mail', 'a@b.test')

  type('Senha', '1234567')
  type('Confirmar senha', '1234567')
  fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
  expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument()
  expect(authClient.signUp.email).not.toHaveBeenCalled()

  type('Senha', '12345678')
  type('Confirmar senha', '12345678')
  fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))
  await waitFor(() => expect(authClient.signUp.email).toHaveBeenCalledTimes(1))
  expect(await screen.findByText('Conta criada com sucesso!')).toBeInTheDocument()
})

it('troca: 7 caracteres não envia, 8 envia', async () => {
  render(<ResetPasswordPage />)
  expect(screen.getByText('Pelo menos 8 caracteres.')).toBeInTheDocument()

  type('Nova senha', '1234567')
  type('Confirmar nova senha', '1234567')
  fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
  expect(await screen.findByText(TOO_SHORT)).toBeInTheDocument()
  expect(authClient.resetPassword).not.toHaveBeenCalled()

  type('Nova senha', '12345678')
  type('Confirmar nova senha', '12345678')
  fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
  await waitFor(() => expect(authClient.resetPassword).toHaveBeenCalledWith({ newPassword: '12345678', token: 't' }))
})
