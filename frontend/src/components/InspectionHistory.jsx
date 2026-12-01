import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Clock,
  ExternalLink,
  History,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/useAuth'
import { DEFECT_TYPES, getDefectMeta } from '../constants/defects'
import { formatCoordinates } from '../utils/fileValidation'
import { filterAndSortInspections } from '../utils/historyFilters'
import DefectBadge from './DefectBadge'
import ImageLightboxModal from './ImageLightboxModal'
import { AlertBanner, EmptyStatePanel, LoadingPanel } from './StatusStates'

export default function InspectionHistory() {
  const { user } = useAuth()
  const userId = user?.id

  const [inspections, setInspections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedInspection, setSelectedInspection] = useState(null)
  const [lightboxImage, setLightboxImage] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')

  const loadHistory = useCallback(async () => {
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
            : { data: null, error: null }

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

      return { records, errorMessage: '' }
    } catch (err) {
      console.error('Inspection history error:', err)
      return {
        records: [],
        errorMessage: err.message || 'Unable to load inspection history.',
      }
    }
  }, [userId])

  useEffect(() => {
    let active = true

    async function run() {
      const { records, errorMessage } = await loadHistory()
      if (!active) return
      setInspections(records)
      setError(errorMessage)
      setLoading(false)
    }

    run()
    return () => {
      active = false
    }
  }, [loadHistory])

  async function handleRefresh() {
    setLoading(true)
    setError('')
    const { records, errorMessage } = await loadHistory()
    setInspections(records)
    setError(errorMessage)
    setLoading(false)
  }

  useEffect(() => {
    if (!selectedInspection || lightboxImage) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedInspection(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedInspection, lightboxImage])

  const filteredInspections = useMemo(
    () =>
      filterAndSortInspections(inspections, {
        searchQuery,
        categoryFilter,
        sortBy,
      }),
    [inspections, searchQuery, categoryFilter, sortBy]
  )

  function formatDate(value) {
    if (!value) return 'Unknown date'
    return new Date(value).toLocaleString()
  }

  function getDefectSummary(counts) {
    if (!counts || typeof counts !== 'object') return []
    return Object.entries(counts).filter(([, count]) => Number(count) > 0)
  }

  function clearFilters() {
    setSearchQuery('')
    setCategoryFilter('all')
    setSortBy('newest')
  }

  if (loading) {
    return <LoadingPanel message="Loading saved inspection history..." />
  }

  return (
    <section className="space-y-6 text-slate-100" aria-labelledby="history-heading">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <History size={14} aria-hidden="true" />
            <span>Saved Inspection Records</span>
          </div>
          <h2 id="history-heading" className="text-2xl font-bold tracking-tight text-white">
            Inspection History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Review previously saved PCB inspections, images, and defect distributions.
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

      {/* Error Message */}
      {error && (
        <AlertBanner variant="error" title="Could not load history">
          {error}
        </AlertBanner>
      )}

      {/* Search & Filter Toolbar */}
      {!error && inspections.length > 0 && (
        <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label htmlFor="history-search" className="sr-only">
              Search inspections
            </label>
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="history-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by defect, date, dimensions, or model..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 transition focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="history-category-filter" className="sr-only">
              Filter by defect category
            </label>
            <div className="relative">
              <SlidersHorizontal
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="history-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none"
              >
                <option value="all">All inspections ({inspections.length})</option>
                <option value="with_defects">With detected defects</option>
                <option value="no_defects">Zero detections</option>
                {DEFECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    Contains: {getDefectMeta(type).label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="history-sort" className="sr-only">
              Sort inspections
            </label>
            <select
              id="history-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 transition focus:border-cyan-500 focus:outline-none"
            >
              <option value="newest">Sort: Newest first</option>
              <option value="oldest">Sort: Oldest first</option>
              <option value="most_defects">Sort: Most defects</option>
              <option value="fewest_defects">Sort: Fewest defects</option>
            </select>
          </div>
        </div>
      )}

      {/* Empty State: No Inspections */}
      {!error && inspections.length === 0 && (
        <EmptyStatePanel
          icon={History}
          title="No saved inspections yet"
          description="Run a PCB defect inspection from the Dashboard tab to automatically store images and detection records here."
        />
      )}

      {/* Empty State: No Matching Search Results */}
      {!error && inspections.length > 0 && filteredInspections.length === 0 && (
        <EmptyStatePanel
          icon={Search}
          title="No matching inspections"
          description="No inspection records matched your current search or filter criteria."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              Clear Search & Filters
            </button>
          }
        />
      )}

      {/* Result Count */}
      {!error && filteredInspections.length > 0 && (
        <p className="text-xs text-slate-400">
          Showing <span className="font-semibold text-slate-200">{filteredInspections.length}</span> of{' '}
          <span className="font-semibold text-slate-200">{inspections.length}</span> saved inspections
        </p>
      )}

      {/* Inspection Cards */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filteredInspections.map((inspection) => {
          const totalDefects = Number(inspection.total_defects ?? 0)
          const defectSummary = getDefectSummary(inspection.defect_counts)

          return (
            <article
              key={inspection.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-sm transition hover:border-slate-700"
            >
              <div className="grid grid-cols-2 gap-px bg-slate-800">
                <div className="relative bg-slate-950">
                  <span className="absolute left-2 top-2 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                    Original
                  </span>
                  {inspection.originalImageUrl ? (
                    <img
                      src={inspection.originalImageUrl}
                      alt={`Original PCB from ${formatDate(inspection.created_at)}`}
                      className="h-40 w-full object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center text-slate-600">
                      <ImageIcon size={24} aria-hidden="true" />
                    </div>
                  )}
                </div>

                <div className="relative bg-slate-950">
                  <span className="absolute left-2 top-2 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                    Annotated
                  </span>
                  {inspection.annotatedImageUrl ? (
                    <img
                      src={inspection.annotatedImageUrl}
                      alt={`Annotated PCB from ${formatDate(inspection.created_at)}`}
                      className="h-40 w-full object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center text-slate-600">
                      <ImageIcon size={24} aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between space-y-4 p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-white">
                        {inspection.model_name || 'YOLOv8 Nano'}
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                        <Clock size={13} aria-hidden="true" />
                        <span>{formatDate(inspection.created_at)}</span>
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                        totalDefects > 0
                          ? 'border-red-500/35 bg-red-500/10 text-red-300'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {totalDefects} {totalDefects === 1 ? 'defect' : 'defects'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
                    <div>
                      <span className="block text-[11px] text-slate-500">Resolution</span>
                      <span className="font-mono text-slate-200">
                        {inspection.image_width} × {inspection.image_height}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">Threshold</span>
                      <span className="font-mono text-slate-200">
                        {Math.round(Number(inspection.confidence_threshold ?? 0.25) * 100)}%
                      </span>
                    </div>
                  </div>

                  {defectSummary.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {defectSummary.map(([name, count]) => (
                        <DefectBadge
                          key={name}
                          defectKey={name}
                          count={count}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No detections at configured threshold.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedInspection(inspection)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm font-medium text-cyan-300 transition hover:bg-cyan-500/20"
                >
                  <span>View Details</span>
                  <ExternalLink size={15} aria-hidden="true" />
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {/* Inspection Details Modal */}
      {selectedInspection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-modal-title"
          className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setSelectedInspection(null)}
        >
          <div
            className="my-6 max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 id="history-modal-title" className="text-xl font-bold text-white">
                  Inspection Details
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                  <Clock size={13} aria-hidden="true" />
                  <span>{formatDate(selectedInspection.created_at)}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedInspection(null)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                aria-label="Close inspection details"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* PCB Images */}
            <div className="grid gap-4 md:grid-cols-2">
              {[
                {
                  label: 'Original PCB Image',
                  url: selectedInspection.originalImageUrl,
                },
                {
                  label: 'Annotated Detection Image',
                  url: selectedInspection.annotatedImageUrl,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                    <h4 className="text-sm font-semibold text-slate-200">
                      {item.label}
                    </h4>
                    {item.url && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxImage({
                            src: item.url,
                            title: item.label,
                            subtitle: `${selectedInspection.image_width} × ${selectedInspection.image_height} px`,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
                      >
                        <Maximize2 size={12} aria-hidden="true" />
                        <span>Enlarge</span>
                      </button>
                    )}
                  </div>

                  {item.url ? (
                    <div className="flex min-h-48 items-center justify-center p-2">
                      <img
                        src={item.url}
                        alt={item.label}
                        className="max-h-72 w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-48 items-center justify-center text-sm text-slate-500">
                      Image unavailable
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Inspection Statistics */}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 md:grid-cols-4">
              <div>
                <p className="text-xs text-slate-400">Total Defects</p>
                <p className="mt-1 text-xl font-bold text-cyan-400">
                  {selectedInspection.total_defects ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Inference Time</p>
                <p className="mt-1 text-xl font-bold text-slate-100">
                  {Number(selectedInspection.inference_time_ms ?? 0).toFixed(2)} ms
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Confidence Threshold</p>
                <p className="mt-1 text-xl font-bold text-slate-100">
                  {Math.round(Number(selectedInspection.confidence_threshold ?? 0.25) * 100)}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Model</p>
                <p className="mt-1 text-sm font-semibold text-slate-100">
                  {selectedInspection.model_name || 'YOLOv8 Nano'}
                </p>
              </div>
            </div>

            {/* Defect Distribution */}
            <h4 className="mb-3 mt-5 text-sm font-semibold uppercase tracking-wider text-slate-300">
              Defect Distribution
            </h4>

            {getDefectSummary(selectedInspection.defect_counts).length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {getDefectSummary(selectedInspection.defect_counts).map(
                  ([name, count]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5"
                    >
                      <DefectBadge defectKey={name} />
                      <span className="font-mono text-sm font-bold text-white">
                        {count}
                      </span>
                    </div>
                  )
                )}
              </div>
            ) : (
              <AlertBanner variant="info">
                No defects were detected at this threshold. Note that zero detections do
                not independently confirm a defect-free PCB.
              </AlertBanner>
            )}

            {/* Individual Detections if recorded */}
            {Array.isArray(selectedInspection.detections) &&
              selectedInspection.detections.length > 0 && (
                <div className="mt-5">
                  <h4 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
                    Individual Detection Details
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full min-w-[480px] text-left text-xs">
                      <thead className="bg-slate-950 text-slate-400">
                        <tr>
                          <th className="px-3.5 py-2.5">#</th>
                          <th className="px-3.5 py-2.5">Defect</th>
                          <th className="px-3.5 py-2.5">Confidence</th>
                          <th className="px-3.5 py-2.5">Bounding Box</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedInspection.detections.map((det, idx) => (
                          <tr
                            key={idx}
                            className="border-t border-slate-800 bg-slate-900/60"
                          >
                            <td className="px-3.5 py-2.5 font-mono text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <DefectBadge defectKey={det.defect} />
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-cyan-300">
                              {(Number(det.confidence || 0) * 100).toFixed(2)}%
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-slate-300">
                              {formatCoordinates(det.coordinates)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            <button
              type="button"
              onClick={() => setSelectedInspection(null)}
              className="mt-6 w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-700"
            >
              Close Details
            </button>
          </div>
        </div>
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
