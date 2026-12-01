import { useState } from 'react'
import { ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react'

import { DEFECT_TYPES, getDefectMeta } from '../constants/defects'
import DefectBadge from './DefectBadge'

export default function DefectReferenceSection() {
  const [expanded, setExpanded] = useState(false)

  return (
    <section
      aria-labelledby="defect-reference-heading"
      className="rounded-xl border border-slate-800 bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-2 text-cyan-400">
            <ShieldCheck size={18} aria-hidden="true" />
          </div>
          <div>
            <h3 id="defect-reference-heading" className="text-sm font-semibold text-white sm:text-base">
              Supported PCB Defect Categories (6 Classes)
            </h3>
            <p className="text-xs text-slate-400">
              Technical definitions for all manufacturing defects detected by YOLOv8 Nano.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls="defect-reference-grid"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
        >
          <span>{expanded ? 'Hide Reference' : 'View Reference'}</span>
          {expanded ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>
      </div>

      {!expanded && (
        <div className="flex flex-wrap gap-2 border-t border-slate-800/80 px-5 py-3">
          {DEFECT_TYPES.map((defect) => (
            <DefectBadge key={defect} defectKey={defect} showCode />
          ))}
        </div>
      )}

      {expanded && (
        <div
          id="defect-reference-grid"
          className="grid gap-3 border-t border-slate-800 p-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {DEFECT_TYPES.map((defect) => {
            const meta = getDefectMeta(defect)

            return (
              <div
                key={defect}
                className="rounded-lg border border-slate-800 bg-slate-950/80 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <DefectBadge defectKey={defect} showCode />
                  <span className="text-[11px] font-medium text-slate-400">
                    {meta.category}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-5 text-slate-300">
                  {meta.description}
                </p>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
