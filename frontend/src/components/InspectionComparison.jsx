import { useEffect, useMemo, useState } from 'react'
import {
  GitCompareArrows,
  RefreshCw,
  Image as ImageIcon,
  TrendingUp,
  TrendingDown,
  Minus,
  Clock,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const DEFECT_TYPES = [
  'mouse_bite',
  'spur',
  'missing_hole',
  'short',
  'open_circuit',
  'spurious_copper',
]

export default function InspectionComparison() {
  const { user } = useAuth()

  const [inspections, setInspections] = useState([])
  const [previousId, setPreviousId] = useState('')
  const [currentId, setCurrentId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchInspections() {
    if (!user?.id) {
      setInspections([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const { data, error: queryError } = await supabase
        .from('inspections')
        .select('*')
        .eq('user_id', user.id)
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
            originalImageUrl:
              originalResult.data?.signedUrl || null,
            annotatedImageUrl:
              annotatedResult.data?.signedUrl || null,
          }
        })
      )

      setInspections(records)

      // Records are ordered newest first.
      setCurrentId(records[0]?.id || '')
      setPreviousId(records[1]?.id || '')
    } catch (err) {
      console.error('Inspection comparison error:', err)
      setError(err.message || 'Unable to load inspections.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInspections()
  }, [user?.id])

  const previousInspection = useMemo(
    () => inspections.find(
      (item) => String(item.id) === String(previousId)
    ),
    [inspections, previousId]
  )

  const currentInspection = useMemo(
    () => inspections.find(
      (item) => String(item.id) === String(currentId)
    ),
    [inspections, currentId]
  )

  function getCount(inspection, defect) {
    return Number(
      inspection?.defect_counts?.[defect] || 0
    )
  }

  function getAverageConfidence(inspection) {
    const detections = Array.isArray(inspection?.detections)
      ? inspection.detections
      : []

    if (detections.length === 0) return null

    const total = detections.reduce(
      (sum, detection) => {
        const value = Number(detection.confidence || 0)

        return sum + (value > 1 ? value / 100 : value)
      },
      0
    )

    return (total / detections.length) * 100
  }

  function formatDate(value) {
    return new Date(value).toLocaleString()
  }

  function getChange(previous, current) {
    const difference = current - previous

    if (difference > 0) {
      return {
        label: `+${difference}`,
        description: 'Count increased',
        color: 'text-red-700 bg-red-50',
        icon: TrendingUp,
      }
    }

    if (difference < 0) {
      return {
        label: `${difference}`,
        description: 'Count decreased',
        color: 'text-green-700 bg-green-50',
        icon: TrendingDown,
      }
    }

    return {
      label: '0',
      description: 'No change',
      color: 'text-slate-700 bg-slate-100',
      icon: Minus,
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-slate-700">
        <RefreshCw className="mr-3 animate-spin" size={22} />
        Loading inspections for comparison...
      </div>
    )
  }

  return (
    <section className="space-y-6 text-slate-900">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <GitCompareArrows size={25} />
            Inspection Comparison
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            Compare defect detection results from two PCB inspections.
          </p>
        </div>

        <button
          onClick={fetchInspections}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Empty State */}
      {!error && inspections.length < 2 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <GitCompareArrows
            className="mx-auto mb-3 text-slate-400"
            size={40}
          />

          <h3 className="text-lg font-semibold">
            Two inspections required
          </h3>

          <p className="mt-2 text-sm text-slate-600">
            Save at least two PCB inspections before comparing results.
          </p>
        </div>
      )}

      {/* Comparison */}
      {!error && inspections.length >= 2 && (
        <>
          {/* Inspection Selection */}
          <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800">
                Previous Inspection
              </label>

              <select
                value={previousId}
                onChange={(e) => setPreviousId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500"
              >
                <option value="">Select previous inspection</option>

                {inspections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDate(item.created_at)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800">
                Current Inspection
              </label>

              <select
                value={currentId}
                onChange={(e) => setCurrentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-blue-500"
              >
                <option value="">Select current inspection</option>

                {inspections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDate(item.created_at)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Same Inspection Warning */}
          {previousId && currentId && previousId === currentId && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
              Please select two different inspections to compare.
            </div>
          )}

          {previousInspection &&
            currentInspection &&
            previousId !== currentId && (
              <>
                {/* Inspection Images */}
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
                    <div
                      key={title}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="border-b border-slate-200 p-4">
                        <h3 className="font-semibold">{title}</h3>

                        <p className="mt-1 text-xs text-slate-500">
                          <Clock size={13} className="mr-1 inline" />
                          {formatDate(item.created_at)}
                        </p>
                      </div>

                      <div className="flex min-h-64 items-center justify-center bg-slate-50 p-3">
                        {item.annotatedImageUrl ? (
                          <img
                            src={item.annotatedImageUrl}
                            alt={`${title} annotated PCB`}
                            className="max-h-80 w-full object-contain"
                          />
                        ) : (
                          <div className="text-center text-slate-400">
                            <ImageIcon
                              className="mx-auto mb-2"
                              size={35}
                            />
                            <p className="text-sm">
                              Annotated image unavailable
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="p-4 text-sm text-slate-600">
                        Image dimensions: {item.image_width} × {item.image_height}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">
                      Previous Defects
                    </p>
                    <p className="mt-2 text-3xl font-bold">
                      {previousInspection.total_defects}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">
                      Current Defects
                    </p>
                    <p className="mt-2 text-3xl font-bold">
                      {currentInspection.total_defects}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm text-slate-500">
                      Difference in Defect Count
                    </p>

                    <p className="mt-2 text-3xl font-bold">
                      {Number(currentInspection.total_defects || 0) -
                        Number(previousInspection.total_defects || 0) > 0
                        ? '+'
                        : ''}
                      {Number(currentInspection.total_defects || 0) -
                        Number(previousInspection.total_defects || 0)}
                    </p>
                  </div>
                </div>

                {/* Defect Category Comparison */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-4 text-lg font-bold">
                    Defect Category Comparison
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="p-3">Defect Category</th>
                          <th className="p-3 text-center">Previous</th>
                          <th className="p-3 text-center">Current</th>
                          <th className="p-3 text-center">Difference</th>
                          <th className="p-3">Change</th>
                        </tr>
                      </thead>

                      <tbody>
                        {DEFECT_TYPES.map((defect) => {
                          const previousCount = getCount(
                            previousInspection,
                            defect
                          )

                          const currentCount = getCount(
                            currentInspection,
                            defect
                          )

                          const change = getChange(
                            previousCount,
                            currentCount
                          )

                          const ChangeIcon = change.icon

                          return (
                            <tr
                              key={defect}
                              className="border-b border-slate-100"
                            >
                              <td className="p-3 font-medium capitalize">
                                {defect.replaceAll('_', ' ')}
                              </td>

                              <td className="p-3 text-center">
                                {previousCount}
                              </td>

                              <td className="p-3 text-center">
                                {currentCount}
                              </td>

                              <td className="p-3 text-center font-semibold">
                                {change.label}
                              </td>

                              <td className="p-3">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${change.color}`}
                                >
                                  <ChangeIcon size={13} />
                                  {change.description}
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
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-4 text-lg font-bold">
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
                        className="rounded-lg bg-slate-50 p-4"
                      >
                        <p className="text-sm text-slate-600">
                          {item.label}
                        </p>

                        <p className="mt-2 text-2xl font-bold">
                          {item.value === null
                            ? 'N/A'
                            : `${item.value.toFixed(2)}%`}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Comparison Summary */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-3 text-lg font-bold">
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
                      <div className="space-y-2 text-sm text-slate-700">
                        <p>
                          Previous inspection recorded{' '}
                          <strong>{previousTotal}</strong> defects.
                        </p>

                        <p>
                          Current inspection recorded{' '}
                          <strong>{currentTotal}</strong> defects.
                        </p>

                        <p>
                          {difference > 0
                            ? `The detected defect count increased by ${difference}.`
                            : difference < 0
                              ? `The detected defect count decreased by ${Math.abs(difference)}.`
                              : 'The detected defect count remained unchanged.'}
                        </p>

                        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-800">
                          This comparison reflects differences in AI detection
                          results only. It does not confirm that physical
                          defects have been repaired or newly developed.
                        </p>
                      </div>
                    )
                  })()}
                </div>
              </>
            )}
        </>
      )}
    </section>
  )
}
