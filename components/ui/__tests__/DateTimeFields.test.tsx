import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { DateField, TimeField } from '../DateTimeFields'

const changes: string[] = []

function Field({ kind, initial = '' }: { kind: 'date' | 'time'; initial?: string }) {
  const [value, setValue] = useState(initial)
  const Component = kind === 'date' ? DateField : TimeField
  return (
    <form>
      <Component
        aria-label="campo"
        value={value}
        onChange={(next) => {
          changes.push(next)
          setValue(next)
        }}
      />
      <button type="button" onClick={() => setValue('')}>limpar</button>
    </form>
  )
}

const input = () => screen.getByLabelText('campo') as HTMLInputElement
const type = (value: string) => fireEvent.change(input(), { target: { value } })

beforeEach(() => {
  changes.length = 0
})

describe('DateField', () => {
  it('shows dd/mm/aaaa and hands out aaaa-mm-dd', () => {
    render(<Field kind="date" initial="2026-03-10" />)
    expect(input().value).toBe('10/03/2026')

    type('31122026')
    expect(input().value).toBe('31/12/2026')
    expect(changes.at(-1)).toBe('2026-12-31')
    expect(input().validity.valid).toBe(true)
  })

  it('accepts a single digit followed by the separator', () => {
    render(<Field kind="date" />)
    type('1/')
    expect(input().value).toBe('01')
  })

  it.each(['31/02/2026', '1012', '99999999'])('blocks the form on %s instead of saving nothing', (text) => {
    render(<Field kind="date" initial="2026-03-10" />)
    type(text)

    expect(changes.at(-1)).toBe('')
    expect(input().validity.valid).toBe(false)
    expect(input().form!.checkValidity()).toBe(false)
  })

  it('takes the day chosen in the native calendar', () => {
    render(<Field kind="date" />)
    fireEvent.change(screen.getByLabelText('Abrir calendário'), { target: { value: '2026-07-04' } })

    expect(input().value).toBe('04/07/2026')
    expect(changes.at(-1)).toBe('2026-07-04')
  })

  it('empties when the value is cleared from outside', () => {
    render(<Field kind="date" initial="2026-03-10" />)
    fireEvent.click(screen.getByText('limpar'))

    expect(input().value).toBe('')
    expect(input().validity.valid).toBe(true)
  })
})

describe('TimeField', () => {
  it.each([
    ['0800', '08:00'],
    ['2359', '23:59'],
    ['8:30', '08:30'],
  ])('reads %s as %s in 24h', (typed, expected) => {
    render(<Field kind="time" />)
    if (typed.includes(':')) {
      type('8:')
      type(`${input().value}:30`)
    } else {
      type(typed)
    }

    expect(input().value).toBe(expected)
    expect(changes.at(-1)).toBe(expected)
  })

  it.each(['2400', '1260', '12'])('rejects %s', (typed) => {
    render(<Field kind="time" />)
    type(typed)

    expect(changes.at(-1)).toBe('')
    expect(input().validity.valid).toBe(false)
  })
})
