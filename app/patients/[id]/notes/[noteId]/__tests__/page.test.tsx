/**
 * O texto agora é guardado sem filtro, então a proteção contra XSS é a exibição.
 */
import { render, screen } from '@testing-library/react'
import NoteDetailPage from '../page'
import { prisma } from '@/lib/prisma'

const db = prisma as unknown as { dailyNote: { findUnique: jest.Mock } }
const hostile = '<img src="x" onerror="alert(1)"> glicemia < 120 <script>alert(2)</script>'

it('mostra HTML digitado como texto, sem criar elementos', async () => {
  db.dailyNote.findUnique.mockResolvedValue({
    id: 'n1', patientId: 'p1', data: new Date('2026-03-10T12:00:00Z'), horaDormiu: null, horaAcordou: null,
    humor: null, detalhesExtras: hostile, tags: ['<b>tag</b>'],
    hourlyNotes: [{ id: 'h1', hora: '08:00', descricao: hostile }],
    patient: { userId: 'test-user-id', nome: 'Sintético' },
  })

  const { container } = render(await NoteDetailPage({ params: Promise.resolve({ id: 'p1', noteId: 'n1' }) }))

  expect(screen.getAllByText(hostile)).toHaveLength(2)
  expect(container.querySelector('img[src="x"], script, b')).toBeNull()
})
