import { useEffect, useRef } from 'react'
import { X, Maximize2 } from 'lucide-react'

export default function ImageLightboxModal({
  isOpen,
  imageSrc,
  title,
  subtitle,
  onClose,
}) {
  const closeButtonRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    closeButtonRef.current?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !imageSrc) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h3
              id="lightbox-modal-title"
              className="flex items-center gap-2 truncate text-sm font-semibold text-slate-100 sm:text-base"
            >
              <Maximize2 size={16} className="shrink-0 text-cyan-400" aria-hidden="true" />
              <span className="truncate">{title}</span>
            </h3>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-slate-400">
                {subtitle}
              </p>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close enlarged image view"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
          >
            <X size={16} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#060911] p-3 sm:p-5">
          <img
            src={imageSrc}
            alt={title}
            className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  )
}
