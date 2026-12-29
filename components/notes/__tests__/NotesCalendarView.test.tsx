import { render, screen } from '@testing-library/react'
import { NotesCalendarView } from '../NotesCalendarView'

it('cada dia anotado é um único link, com data e humor no nome', () => {
  jest.useFakeTimers({ now: new Date('2026-03-15T12:00:00Z') })
  render(
    <NotesCalendarView
      patientId="p1"
      dailyNotes={[
        {
          id: 'n1', data: new Date('2026-03-10T12:00:00Z'), horaDormiu: '22:00', horaAcordou: '07:00',
          humor: 4, detalhesExtras: null, tags: [], hourlyNotes: [],
        },
      ]}
    />
  )

  const links = screen.getAllByRole('link')
  expect(links).toHaveLength(1)
  expect(links[0]).toHaveAccessibleName('10 de março, com anotação, humor Bom')
  expect(links[0]).toHaveAttribute('href', '/patients/p1/notes/n1')
  jest.useRealTimers()
})
