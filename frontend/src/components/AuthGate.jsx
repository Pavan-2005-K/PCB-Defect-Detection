
import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'

export default function AuthGate({ children }) {
  const { user, loading, login, register } = useAuth()

  const [isRegister, setIsRegister] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)

    try {
      if (isRegister) {
        if (!fullName.trim()) {
          throw new Error('Please enter your full name.')
        }

        if (password.length < 6) {
          throw new Error('Password must contain at least 6 characters.')
        }

        const data = await register(
          fullName.trim(),
          email.trim(),
          password
        )

        if (!data.session) {
          setMessage(
            'Account created. Please check your email to confirm your account before logging in.'
          )
        } else {
          setMessage('Registration successful!')
        }
      } else {
        await login(email.trim(), password)
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        Checking your session...
      </div>
    )
  }

  if (user) {
    return children
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-10 text-white">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl md:grid-cols-2">

        <div className="hidden flex-col justify-between bg-gradient-to-br from-blue-700 to-indigo-950 p-10 md:flex">
          <div>
            <div className="mb-8 flex items-center gap-3">
              <div className="rounded-xl bg-white/15 p-3">
                <span className="text-2xl">◈</span>
              </div>
              <h1 className="text-2xl font-bold">PCBVision</h1>
            </div>

            <h2 className="text-4xl font-bold leading-tight">
              Intelligent PCB Defect Detection
            </h2>

            <p className="mt-5 leading-7 text-blue-100">
              Inspect printed circuit boards using computer vision
              and deep learning. Detect, localize, and analyze
              manufacturing defects.
            </p>
          </div>

          <p className="text-sm text-blue-200">
            AI-powered PCB Inspection Platform
          </p>
        </div>

        <div className="p-7 sm:p-10">
          <div className="mb-8 md:hidden">
            <h1 className="text-3xl font-bold text-blue-400">
              PCBVision
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              AI-powered PCB Inspection Platform
            </p>
          </div>

          <h2 className="text-3xl font-bold">
            {isRegister ? 'Create Account' : 'Welcome Back'}
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            {isRegister
              ? 'Register to start inspecting PCB images.'
              : 'Sign in to access your PCB inspection dashboard.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">

            {isRegister && (
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                minLength={6}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-300">
                {message}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : isRegister
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-400">
            {isRegister
              ? 'Already have an account?'
              : "Don't have an account?"}

            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister)
                setError('')
                setMessage('')
              }}
              className="ml-2 font-semibold text-blue-400 hover:text-blue-300"
            >
              {isRegister ? 'Sign In' : 'Register'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
