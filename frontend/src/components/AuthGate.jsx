import { useState } from 'react'
import {
  Cpu,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  Microscope,
  ShieldCheck,
  User,
} from 'lucide-react'

import { useAuth } from '../contexts/useAuth'
import { DEFECT_TYPES } from '../constants/defects'
import DefectBadge from './DefectBadge'
import { AlertBanner, LoadingPanel } from './StatusStates'

export default function AuthGate({ children }) {
  const { user, loading, configError, login, register } = useAuth()

  const [isRegister, setIsRegister] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    const trimmedEmail = email.trim()
    const trimmedName = fullName.trim()

    if (isRegister && !trimmedName) {
      setError('Please enter your full name.')
      return
    }

    if (!trimmedEmail) {
      setError('Please enter your email address.')
      return
    }

    if (isRegister && password.length < 6) {
      setError('Password must contain at least 6 characters.')
      return
    }

    setSubmitting(true)

    try {
      if (isRegister) {
        const data = await register(trimmedName, trimmedEmail, password)

        if (!data.session) {
          setMessage(
            'Account created. Please check your email to confirm your account before signing in.'
          )
        } else {
          setMessage('Registration successful!')
        }
      } else {
        await login(trimmedEmail, password)
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    } finally {
      setSubmitting(false)
    }
  }

  function toggleAuthMode() {
    setIsRegister((prev) => !prev)
    setError('')
    setMessage('')
    setShowPassword(false)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070b14] px-4 text-slate-100">
        <div className="w-full max-w-sm">
          <LoadingPanel message="Verifying your inspection session..." minHeightClass="min-h-40" />
        </div>
      </div>
    )
  }

  if (configError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b14] px-4 py-10 text-slate-100">
        <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
              <Microscope size={22} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100">
                PCBVision Configuration Required
              </h1>
              <p className="text-xs text-slate-400">
                Supabase client environment check
              </p>
            </div>
          </div>

          <AlertBanner variant="warning" title="Missing Environment Variables">
            <p>{configError}</p>
            <p className="mt-2 text-xs text-slate-300">
              Create <code className="rounded bg-slate-950 px-1.5 py-0.5 text-cyan-300">frontend/.env</code> with{' '}
              <code className="rounded bg-slate-950 px-1.5 py-0.5 text-cyan-300">VITE_SUPABASE_URL</code> and{' '}
              <code className="rounded bg-slate-950 px-1.5 py-0.5 text-cyan-300">VITE_SUPABASE_PUBLISHABLE_KEY</code>, then restart the Vite server.
            </p>
          </AlertBanner>
        </div>
      </main>
    )
  }

  if (user) {
    return children
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#070b14] px-4 py-8 text-slate-100">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl md:grid-cols-12">
        {/* Industrial Branding & Overview Column */}
        <section
          aria-label="PCBVision system overview"
          className="hidden flex-col justify-between border-r border-slate-800 bg-gradient-to-b from-slate-900 via-[#0b1426] to-[#070d1a] p-8 md:col-span-6 md:flex lg:p-10"
        >
          <div>
            <div className="mb-8 flex items-center gap-3">
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-cyan-400">
                <Microscope className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <span className="text-xl font-bold tracking-tight text-white">
                  PCB<span className="text-cyan-400">Vision</span>
                </span>
                <p className="text-xs text-slate-400">
                  Industrial Quality Inspection
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300">
              <Cpu size={14} aria-hidden="true" />
              <span>YOLOv8 Nano Inference Pipeline</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
              AI-Based PCB Defect Detection and Localization
            </h1>

            <p className="mt-4 text-sm leading-6 text-slate-300">
              Inspect printed circuit board imagery, localize manufacturing anomalies
              with bounding boxes, track inspection history, and export engineering
              reports.
            </p>

            <div className="mt-7">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Supported Defect Classes
              </p>
              <div className="flex flex-wrap gap-2">
                {DEFECT_TYPES.map((defect) => (
                  <DefectBadge key={defect} defectKey={defect} />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 border-t border-slate-800/80 pt-5 text-xs text-slate-400">
            <ShieldCheck size={15} className="shrink-0 text-emerald-400" aria-hidden="true" />
            <span>Authenticated inspection records protected per user session</span>
          </div>
        </section>

        {/* Authentication Form Column */}
        <section
          aria-labelledby="auth-heading"
          className="p-6 sm:p-9 md:col-span-6"
        >
          <div className="mb-6 flex items-center gap-3 md:hidden">
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2 text-cyan-400">
              <Microscope className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-bold text-white">
                PCB<span className="text-cyan-400">Vision</span>
              </p>
              <p className="text-xs text-slate-400">
                PCB Quality Inspection Platform
              </p>
            </div>
          </div>

          <h2 id="auth-heading" className="text-2xl font-bold tracking-tight text-white">
            {isRegister ? 'Create Inspector Account' : 'Sign In to PCBVision'}
          </h2>

          <p className="mt-1.5 text-sm text-slate-400">
            {isRegister
              ? 'Register with your email to save and analyze PCB inspections.'
              : 'Authenticate to access detection, history, analytics, and reports.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="mb-1.5 block text-sm font-medium text-slate-200"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    required
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@example.com"
                  autoComplete="email"
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-sm font-medium text-slate-200"
                >
                  Password
                </label>
                {isRegister && (
                  <span className="text-xs text-slate-400">
                    Minimum 6 characters
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-11 text-sm text-white placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff size={16} aria-hidden="true" />
                  ) : (
                    <Eye size={16} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <AlertBanner variant="error">{error}</AlertBanner>
            )}

            {message && (
              <AlertBanner variant="success">{message}</AlertBanner>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />
                  <span>{isRegister ? 'Creating Account...' : 'Signing In...'}</span>
                </>
              ) : (
                <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
            {isRegister
              ? 'Already have an account?'
              : "Don't have an account?"}
            <button
              type="button"
              onClick={toggleAuthMode}
              className="ml-2 font-semibold text-cyan-400 transition hover:text-cyan-300"
            >
              {isRegister ? 'Sign In' : 'Register'}
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}
