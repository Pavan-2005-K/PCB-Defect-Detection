import { getDefectMeta } from '../constants/defects'

export default function DefectBadge({
  defectKey,
  count,
  showCode = false,
  className = '',
}) {
  const meta = getDefectMeta(defectKey)

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${meta.badgeClass} ${className}`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
        aria-hidden="true"
      />
      {showCode && (
        <span className="font-mono text-[10px] opacity-80">
          [{meta.shortCode}]
        </span>
      )}
      <span>{meta.label}</span>
      {count !== undefined && count !== null && (
        <span className="ml-0.5 font-mono font-semibold">
          ({count})
        </span>
      )}
    </span>
  )
}
