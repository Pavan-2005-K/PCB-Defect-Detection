import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../contexts/authContextObject'
import AuthGate from '../AuthGate'

function renderWithAuth(overrides = {}) {
  const value = {
    user: null,
    session: null,
    loading: false,
    configError: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    isAuthenticated: false,
    ...overrides,
  }

  return render(
    <AuthContext.Provider value={value}>
      <AuthGate>
        <div>Authenticated Dashboard</div>
      </AuthGate>
    </AuthContext.Provider>
  )
}

describe('AuthGate accessibility and authentication states', () => {
  it('renders login form with accessible labels and password visibility toggle', () => {
    renderWithAuth()

    const emailInput = screen.getByLabelText(/Email Address/i)
    const passwordInput = screen.getByLabelText(/^Password$/i)

    expect(emailInput).toBeInTheDocument()
    expect(passwordInput).toHaveAttribute('type', 'password')

    const toggleButton = screen.getByRole('button', { name: /Show password/i })
    fireEvent.click(toggleButton)
    expect(passwordInput).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: /Hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  it('switches to registration mode and validates required full name', () => {
    renderWithAuth()

    fireEvent.click(screen.getByRole('button', { name: /Register/i }))
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter your full name.'
    )
  })

  it('renders children when user is authenticated', () => {
    renderWithAuth({
      user: { id: 'user-1', email: 'qa@example.com' },
      isAuthenticated: true,
    })

    expect(screen.getByText('Authenticated Dashboard')).toBeInTheDocument()
  })

  it('renders configuration diagnostic when Supabase env vars are missing', () => {
    renderWithAuth({
      configError: 'Supabase environment variables are missing.',
    })

    expect(
      screen.getByText(/PCBVision Configuration Required/i)
    ).toBeInTheDocument()
  })
})
