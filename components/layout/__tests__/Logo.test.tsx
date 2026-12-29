import { render, screen } from '@testing-library/react'
import { Logo } from '../Logo'

describe('Logo', () => {
  it('should render logo link', () => {
    render(<Logo />)

    const link = screen.getByRole('link')
    expect(link).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '/dashboard')
  })

  it('should render Medical Notes text', () => {
    render(<Logo />)

    expect(screen.getByText('Medical Notes')).toBeInTheDocument()
    expect(screen.getByText('Anotações Médicas')).toBeInTheDocument()
  })

  it('should draw a library icon instead of an emoji', () => {
    const { container } = render(<Logo />)

    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(screen.queryByText('🩺')).not.toBeInTheDocument()
  })
})
