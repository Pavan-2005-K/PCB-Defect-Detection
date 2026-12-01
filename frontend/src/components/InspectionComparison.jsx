import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Clock,
  GitCompareArrows,
  Image as ImageIcon,
  Maximize2,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/useAuth'
import { DEFECT_TYPES } from '../constants/defects'
import DefectBadge from './DefectBadge'
import ImageLightboxModal from './ImageLightboxModal'
import { AlertBanner, EmptyStatePanel, LoadingPanel } from './StatusStates'

export default function InspectionComparison() {
  const { user } = useAuth()
  const userId = user?.id

  const [inspections, setInspections] = useState([])
  const [previousId, setPreviousId] = useState('')
  const [currentId, setCurrentId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lightboxImage, setLightboxImage] = useState(null)

  const loadInspections = useCallback(async () => {
    if (!userId || !supabase) {
      return { records: [], errorMessage: '' }
    }

    try {
      const { data, error: queryError } = await supabase
        .from('inspections')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (queryError) throw queryError

      const records = await Promise.all(
        (data || []).map(async (record) => {
          const originalResult = record.original_image_path
            ? await supabase.storage
                .from('pcb-inspections')
                .createSignedUrl(record.original_image_path, 3600)
            : { data: null }

          const annotatedResult = record.annotated_image_path
            ? await supabase.storage
                .from('pcb-inspections')
                .createSignedUrl(record.annotated_image_path, 3600)
            : { data: null }

          return {
            ...record,
            originalImageUrl: originalResult.data?.signedUrl || null,
            annotatedImageUrl: annotatedResult.data?.signedUrl || null,
          }
        })
      )

      return { records, errorMessage: '' }
    } catch (err) {
      console.error('Inspection comparison error:', err)
      return {
        records: [],
        errorMessage: err.message || 'Unable to load inspections.',
      }
    }
  }, [userId])

  useEffect(() => {
    let active = true

    async function run() {
      const { records, errorMessage } = await loadInspections()
      if (!active) return
      setInspections(records)
      setError(errorMessage)
      // Records are ordered newest first.
      setCurrentId(records[0]?.id || '')
      setPreviousId(records[1]?.id || '')
      setLoading(false)
    }

    run()
    return () => {
      active = false
    }
  }, [loadInspections])

  async function handleRefresh() {
    setLoading(true)
    setError('')
    const { records, errorMessage } = await loadInspections()
    setInspections(records)
    setError(errorMessage)
    setCurrentId(records[0]?.id || '')
    setPreviousId(records[1]?.id || '')
    setLoading(false)
  }

  const previousInspection = useMemo(
    () =>
      inspections.find(
        (item) => String(item.id) === String(previousId)
      ),
    [inspections, previousId]
  )

  const currentInspection = useMemo(
    () =>
      inspections.find(
        (item) => String(item.id) === String(currentId)
      ),
    [inspections, currentId]
  )

  function getCount(inspection, defect) {
    return Number(inspection?.defect_counts?.[defect] || 0)
  }

  function getAverageConfidence(inspection) {
    const detections = Array.isArray(inspection?.detections)
      ? inspection.detections
      : []

    if (detections.length === 0) return null

    const total = detections.reduce((sum, detection) => {
      const value = Number(detection.confidence || 0)
      return sum + (value > 1 ? value / 100 : value)
    }, 0)

    return (total / detections.length) * 100
  }

  function formatDate(value) {
    if (!value) return 'Unknown date'
    return new Date(value).toLocaleString()
  }

  function getChange(previous, current) {
    const difference = current - previous

    if (difference > 0) {
      return {
        label: `+${difference}`,
        description: 'Count increased',
        color: 'border-red-500/35 bg-red-500/10 text-red-300',
        icon: TrendingUp,
      }
    }

    if (difference < 0) {
      return {
        label: `${difference}`,
        description: 'Count decreased',
        color: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
        icon: TrendingDown,
      }
    }

    return {
      label: '0',
      description: 'No change',
      color: 'border-slate-700 bg-slate-800 text-slate-300',
      icon: Minus,
    }
  }

  if (loading) {
    return <LoadingPanel message="Loading inspections for comparison..." />
  }

  return (
    <section className="space-y-6 text-slate-100" aria-labelledby="comparison-heading">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <GitCompareArrows size={14} aria-hidden="true" />
            <span>Side-by-Side Evaluation</span>
          </div>
          <h2 id="comparison-heading" className="text-2xl font-bold tracking-tight text-white">
            Inspection Comparison
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Compare annotated images, defect counts, and average confidence across two inspections.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <AlertBanner variant="error" title="Could not load inspections">
          {error}
        </AlertBanner>
      )}

      {/* Empty State */}
      {!error && inspections.length < 2 && (
        <EmptyStatePanel
          icon={GitCompareArrows}
          title="Two saved inspections required"
          description="Save at least two PCB inspections on the Dashboard before comparing detection results side by side."
        />
      )}

      {/* Comparison */}
      {!error && inspections.length >= 2 && (
        <>
          {/* Inspection Selection */}
          <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="compare-previous-select"
                className="mb-2 block text-sm font-semibold text-slate-200"
              >
                Previous (Baseline) Inspection
              </label>

              <select
                id="compare-previous-select"
                value={previousId}
                onChange={(e) => setPreviousId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Select previous inspection</option>

                {inspections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDate(item.created_at)} ({item.total_defects ?? 0} defects)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="compare-current-select"
                className="mb-2 block text-sm font-semibold text-slate-200"
              >
                Current Inspection
              </label>

              <select
                id="compare-current-select"
                value={currentId}
                onChange={(e) => setCurrentId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Select current inspection</option>

                {inspections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDate(item.created_at)} ({item.total_defects ?? 0} defects)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Same Inspection Warning */}
          {previousId && currentId && previousId === currentId && (
            <AlertBanner variant="warning" title="Identical inspection selected">
              Please select two different inspections to compare results.
            </AlertBanner>
          )}

          {previousInspection &&
            currentInspection &&
            previousId !== currentId && (
              <>
                {/* Side-by-Side Annotated Images */}
                <div className="grid gap-5 md:grid-cols-2">
                  {[
                    {
                      title: 'Previous Inspection',
                      item: previousInspection,
                    },
                    {
                      title: 'Current Inspection',
                      item: currentInspection,
                    },
                  ].map(({ title, item }) => (
                    <article
                      key={title}
                      className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-3 border-b border-slate-800 p-4">
                        <div>
                          <h3 className="font-semibold text-white">{title}</h3>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                            <Clock size={13} aria-hidden="true" />
                            <span>{formatDate(item.created_at)}</span>
                          </p>
                        </div>

                        {item.annotatedImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                src: item.annotatedImageUrl,
                                title: `${title} — Annotated PCB`,
                                subtitle: `${formatDate(item.created_at)} · ${item.image_width} × ${item.image_height} px`,
                              })
                            }
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-300"
                          >
                            <Maximize2 size={13} aria-hidden="true" />
                            <span>Enlarge</span>
                          </button>
                        )}
                      </div>

                      <div className="flex min-h-64 items-center justify-center bg-[#060911] p-3">
                        {item.annotatedImageUrl ? (
                          <img
                            src={item.annotatedImageUrl}
                            alt={`${title} annotated PCB`}
                            className="max-h-80 w-full object-contain"
                          />
                        ) : (
                          <div className="text-center text-slate-500">
                            <ImageIcon
                              className="mx-auto mb-2"
                              size={32}
                              aria-hidden="true"
                            />
                            <p className="text-sm">Annotated image unavailable</p>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
                        <span>
                          Dimensions:{' '}
                          <strong className="font-mono text-slate-200">
                            {item.image_width} × {item.image_height}
                          </strong>
                        </span>
                        <span>
                          Threshold:{' '}
                          <strong className="font-mono text-slate-200">
                            {Math.round(Number(item.confidence_threshold ?? 0.25) * 100)}%
                          </strong>
                        </span>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Summary Cards */}
                {(() => {
                  const prevTotal = Number(previousInspection.total_defects || 0)
                  const currTotal = Number(currentInspection.total_defects || 0)
                  const diff = currTotal - prevTotal
                  const summaryChange = getChange(prevTotal, currTotal)
                  const SummaryIcon = summaryChange.icon

                  return (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                        <p className="text-sm text-slate-400">Previous Defects</p>
                        <p className="mt-2 font-mono text-3xl font-bold text-white">
                          {prevTotal}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                        <p className="text-sm text-slate-400">Current Defects</p>
                        <p className="mt-2 font-mono text-3xl font-bold text-cyan-400">
                          {currTotal}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                        <p className="text-sm text-slate-400">
                          Difference in Defect Count
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <span className="font-mono text-3xl font-bold text-white">
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${summaryChange.color}`}
                          >
                            <SummaryIcon size={13} aria-hidden="true" />
                            <span>{summaryChange.description}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })()}

                {/* Defect Category Comparison */}
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="mb-4 text-base font-semibold text-white sm:text-lg">
                    Defect Category Comparison
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-950/80 text-xs uppercase tracking-wider text-slate-400">
                          <th className="p-3">Defect Category</th>
                          <th className="p-3 text-center">Previous</th>
                          <th className="p-3 text-center">Current</th>
                          <th className="p-3 text-center">Difference</th>
                          <th className="p-3">Change</th>
                        </tr>
                      </thead>

                      <tbody>
                        {DEFECT_TYPES.map((defect) => {
                          const previousCount = getCount(previousInspection, defect)
                          const currentCount = getCount(currentInspection, defect)
                          const change = getChange(previousCount, currentCount)
                          const ChangeIcon = change.icon

                          return (
                            <tr
                              key={defect}
                              className="border-b border-slate-800/70 last:border-0"
                            >
                              <td className="p-3">
                                <DefectBadge defectKey={defect} />
                              </td>

                              <td className="p-3 text-center font-mono text-slate-200">
                                {previousCount}
                              </td>

                              <td className="p-3 text-center font-mono text-slate-200">
                                {currentCount}
                              </td>

                              <td className="p-3 text-center font-mono font-semibold text-white">
                                {change.label}
                              </td>

                              <td className="p-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${change.color}`}
                                >
                                  <ChangeIcon size={13} aria-hidden="true" />
                                  <span>{change.description}</span>
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Confidence Comparison */}
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="mb-4 text-base font-semibold text-white sm:text-lg">
                    Average Detection Confidence
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      {
                        label: 'Previous Inspection',
                        value: getAverageConfidence(previousInspection),
                      },
                      {
                        label: 'Current Inspection',
                        value: getAverageConfidence(currentInspection),
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-lg border border-slate-800 bg-slate-950 p-4"
                      >
                        <p className="text-sm text-slate-400">{item.label}</p>
                        <p className="mt-2 font-mono text-2xl font-bold text-cyan-400">
                          {item.value === null
                            ? 'N/A'
                            : `${item.value.toFixed(2)}%`}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Comparison Summary */}
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <h3 className="mb-3 text-base font-semibold text-white sm:text-lg">
                    Comparison Summary
                  </h3>

                  {(() => {
                    const previousTotal = Number(
                      previousInspection.total_defects || 0
                    )
                    const currentTotal = Number(
                      currentInspection.total_defects || 0
                    )
                    const difference = currentTotal - previousTotal

                    return (
                      <div className="space-y-3 text-sm text-slate-300">
                        <p>
                          Previous inspection recorded{' '}
                          <strong className="text-white">{previousTotal}</strong>{' '}
                          {previousTotal === 1 ? 'defect' : 'defects'}, and current
                          inspection recorded{' '}
                          <strong className="text-white">{currentTotal}</strong>{' '}
                          {currentTotal === 1 ? 'defect' : 'defects'}.{' '}
                          {difference > 0
                            ? `The detected defect count increased by ${difference}.`
                            : difference < 0
                              ? `The detected defect count decreased by ${Math.abs(difference)}.`
                              : 'The detected defect count remained unchanged.'}
                        </p>

                        <AlertBanner variant="warning" title="Interpretation Notice">
                          This comparison reflects differences in AI detection
                          results only. It does not confirm that physical defects
                          have been repaired or newly developed.
                        </AlertBanner>
                      </div>
                    )
                  })()}
                </div>
              </>
            )}
        </>
      )}

      <ImageLightboxModal
        isOpen={Boolean(lightboxImage)}
        imageSrc={lightboxImage?.src}
        title={lightboxImage?.title}
        subtitle={lightboxImage?.subtitle}
        onClose={() => setLightboxImage(null)}
      />
    </section>
  )
}
