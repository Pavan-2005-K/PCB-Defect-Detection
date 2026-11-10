import { useEffect, useState } from 'react'
import {
  History,
  RefreshCw,
  Image as ImageIcon,
  Clock,
  X,
  ExternalLink,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export default function InspectionHistory() {
  const { user } = useAuth()

  const [inspections, setInspections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedInspection, setSelectedInspection] = useState(null)

  async function fetchHistory() {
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
          const originalResult = await supabase.storage
            .from('pcb-inspections')
            .createSignedUrl(record.original_image_path, 3600)

          const annotatedResult = record.annotated_image_path
            ? await supabase.storage
                .from('pcb-inspections')
                .createSignedUrl(record.annotated_image_path, 3600)
            : { data: null, error: null }

          return {
            ...record,
            originalImageUrl: originalResult.data?.signedUrl || null,
            annotatedImageUrl: annotatedResult.data?.signedUrl || null,
          }
        })
      )

      setInspections(records)
    } catch (err) {
      console.error('Inspection history error:', err)
      setError(err.message || 'Unable to load inspection history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistory()
  }, [user?.id])

  function formatDate(value) {
    return new Date(value).toLocaleString()
  }

  function getDefectSummary(counts) {
    if (!counts || typeof counts !== 'object') return []

    return Object.entries(counts).filter(([, count]) => Number(count) > 0)
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center text-slate-700">
        <RefreshCw className="mr-3 animate-spin" size={22} />
        <span>Loading inspection history...</span>
      </div>
    )
  }

  return (
    <section className="space-y-6 text-slate-900">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Inspection History
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            View your previously saved PCB inspections.
          </p>
        </div>

        <button
          onClick={fetchHistory}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-700 transition hover:bg-slate-100"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Empty State */}
      {!error && inspections.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <History className="mx-auto mb-3 text-slate-400" size={40} />

          <h3 className="text-lg font-semibold text-slate-900">
            No inspections yet
          </h3>

          <p className="mt-2 text-sm text-slate-600">
            Your saved PCB inspections will appear here.
          </p>
        </div>
      )}

      {/* Inspection Cards */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {inspections.map((inspection) => (
          <article
            key={inspection.id}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm"
          >
            <div className="grid grid-cols-2 gap-1 bg-slate-100">
              {inspection.originalImageUrl ? (
                <img
                  src={inspection.originalImageUrl}
                  alt="Original PCB"
                  className="h-40 w-full object-contain"
                />
              ) : (
                <div className="flex h-40 items-center justify-center">
                  <ImageIcon className="text-slate-400" />
                </div>
              )}

              {inspection.annotatedImageUrl ? (
                <img
                  src={inspection.annotatedImageUrl}
                  alt="Annotated PCB"
                  className="h-40 w-full object-contain"
                />
              ) : (
                <div className="flex h-40 items-center justify-center">
                  <ImageIcon className="text-slate-400" />
                </div>
              )}
            </div>

            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">
                  PCB Inspection
                </h3>

                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                  {inspection.total_defects} defects
                </span>
              </div>

              <p className="flex items-center gap-2 text-xs text-slate-500">
                <Clock size={14} />
                {formatDate(inspection.created_at)}
              </p>

              <p className="text-sm text-slate-600">
                Image: {inspection.image_width} × {inspection.image_height}
              </p>

              <div className="flex flex-wrap gap-2">
                {getDefectSummary(inspection.defect_counts).map(
                  ([name, count]) => (
                    <span
                      key={name}
                      className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
                    >
                      {name.replaceAll('_', ' ')}: {count}
                    </span>
                  )
                )}
              </div>

              <button
                onClick={() => setSelectedInspection(inspection)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
              >
                View Details
                <ExternalLink size={15} />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Inspection Details Modal */}
      {selectedInspection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4"
          onClick={() => setSelectedInspection(null)}
        >
          <div
            className="my-8 w-full max-w-5xl rounded-xl bg-white p-6 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">
                Inspection Details
              </h3>

              <button
                onClick={() => setSelectedInspection(null)}
                className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mb-4 text-sm text-slate-600">
              {formatDate(selectedInspection.created_at)}
            </p>

            {/* PCB Images */}
            <div className="grid gap-4 md:grid-cols-2">
              {[
                {
                  label: 'Original PCB Image',
                  url: selectedInspection.originalImageUrl,
                },
                {
                  label: 'Detected PCB Image',
                  url: selectedInspection.annotatedImageUrl,
                },
              ].map((item) => (
                <div key={item.label}>
                  <h4 className="mb-2 font-semibold text-slate-800">
                    {item.label}
                  </h4>

                  {item.url ? (
                    <div className="flex min-h-48 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <img
                        src={item.url}
                        alt={item.label}
                        className="max-h-80 w-full rounded-lg object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-48 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                      <p className="text-sm text-slate-500">
                        Image unavailable
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Inspection Statistics */}
            <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 md:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-600">
                  Total defects
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {selectedInspection.total_defects}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600">
                  Inference time
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {selectedInspection.inference_time_ms} ms
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600">
                  Confidence threshold
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {selectedInspection.confidence_threshold}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600">
                  Model
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {selectedInspection.model_name || 'YOLOv8 Nano'}
                </p>
              </div>
            </div>

            {/* Defect Distribution */}
            <h4 className="mb-3 mt-5 font-semibold text-slate-900">
              Defect Distribution
            </h4>

            <div className="space-y-2">
              {getDefectSummary(selectedInspection.defect_counts).length > 0 ? (
                getDefectSummary(selectedInspection.defect_counts).map(
                  ([name, count]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <span className="text-sm font-medium capitalize text-slate-700">
                        {name.replaceAll('_', ' ')}
                      </span>

                      <span className="font-semibold text-slate-900">
                        {count}
                      </span>
                    </div>
                  )
                )
              ) : (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                  No defects detected in this inspection.
                </p>
              )}
            </div>

            {/* Close Button */}
            <button
              onClick={() => setSelectedInspection(null)}
              className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-3 font-medium text-white transition hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </section>
  )
}