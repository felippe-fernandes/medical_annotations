import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { DeleteButton } from '../DeleteButton'

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }))
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

const push = jest.fn()
const refresh = jest.fn()

const patient = () =>
  render(<DeleteButton itemType="patient" itemId="patient-123" itemName="João Silva" redirectTo="/patients" />)

const open = () => userEvent.click(screen.getByRole('button', { name: 'Excluir paciente' }))
const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Sim, excluir' }))

describe('DeleteButton', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useRouter as jest.Mock).mockReturnValue({ push, refresh })
    global.fetch = jest.fn(async () => ({ ok: true })) as unknown as typeof fetch
    global.confirm = jest.fn()
  })

  it('asks in an app dialog that names the patient, not in the browser confirm', async () => {
    patient()
    await open()

    expect(screen.getByRole('alertdialog')).toHaveTextContent('Excluir o paciente João Silva?')
    expect(screen.getByRole('alertdialog')).toHaveTextContent('lixeira')
    expect(global.confirm).not.toHaveBeenCalled()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('does not delete when the person cancels', async () => {
    patient()
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('deletes the patient and leaves the screen', async () => {
    patient()
    await open()
    await confirm()

    expect(global.fetch).toHaveBeenCalledWith('/api/patients/patient-123', { method: 'DELETE' })
    expect(push).toHaveBeenCalledWith('/patients')
    expect(refresh).toHaveBeenCalled()
  })

  it('deletes a note through the notes route', async () => {
    render(<DeleteButton itemType="note" itemId="note-123" itemName="01/01/2024" redirectTo="/patients/p" />)
    await userEvent.click(screen.getByRole('button', { name: 'Excluir anotação' }))
    await confirm()

    expect(global.fetch).toHaveBeenCalledWith('/api/notes/note-123', { method: 'DELETE' })
  })

  it.each([
    ['the server refuses', async () => ({ ok: false })],
    ['the network fails', async () => Promise.reject(new Error('offline'))],
  ])('says what to do when %s, and stays on the screen', async (_name, response) => {
    global.fetch = jest.fn(response) as unknown as typeof fetch
    patient()
    await open()
    await confirm()

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('tente de novo')))
    expect(push).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Excluir paciente' })).toBeEnabled()
  })

  it('cannot be sent twice', async () => {
    global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch
    patient()
    await open()
    await confirm()

    expect(screen.getByRole('button', { name: 'Excluindo...' })).toBeDisabled()
  })
})
