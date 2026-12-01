import { AlertCircle, CheckCircle2, Info, LoaderCircle } from 'lucide-react'

export function LoadingPanel({ message = 'Loading...', minHeightClass = 'min-h-64' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex ${minHeightClass} flex-col items-center justify-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-8 text-center text-slate-300`}
    >
      <LoaderCircle className="h-7 w-7 animate-spin text-cyan-400" aria-hidden="true" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  )
}

export function EmptyStatePanel({
  icon: Icon,
  title,
  description,
  action,
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center sm:p-10">
      {Icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-400">
          <Icon size={24} aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-100 sm:text-lg">
        {title}
      </h3>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

const ALERT_VARIANTS = {
  error: {
    container: 'border-red-500/35 bg-red-500/10 text-red-200',
    icon: AlertCircle,
    iconColor: 'text-red-400',
    role: 'alert',
  },
  warning: {
    container: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
    icon: AlertCircle,
    iconColor: 'text-amber-400',
    role: 'status',
  },
  success: {
    container: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
    role: 'status',
  },
  info: {
    container: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-100',
    icon: Info,
    iconColor: 'text-cyan-400',
    role: 'status',
  },
}

export function AlertBanner({ variant = 'info', title, children, className = '' }) {
  const config = ALERT_VARIANTS[variant] || ALERT_VARIANTS.info
  const Icon = config.icon

  return (
    <div
      role={config.role}
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${config.container} ${className}`}
    >
      <Icon
        size={18}
        className={`mt-0.5 shrink-0 ${config.iconColor}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5 opacity-95' : ''}>{children}</div>
      </div>
    </div>
  )
}
