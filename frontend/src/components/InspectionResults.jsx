import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Info,
  LoaderCircle,
  Maximize2,
  RotateCcw,
} from 'lucide-react'

import { DEFECT_TYPES, getDefectMeta } from '../constants/defects'
import { formatCoordinates } from '../utils/fileValidation'
import DefectBadge from './DefectBadge'
import ImageLightboxModal from './ImageLightboxModal'
import { AlertBanner } from './StatusStates'

export default function InspectionResults({
  result,
  originalPreview,
  confidence,
  savingInspection,
  saveMessage,
  reportLoading,
  csvLoading,
  loading,
  onDownloadReport,
  onDownloadCsv,
  onReset,
}) {
  const [lightboxImage, setLightboxImage] = useState(null)

  if (!result) return null

  const totalDefects = Number(result.total_defects ?? 0)
  const defectCounts = result.defect_counts || {}
  const detections = Array.isArray(result.detections) ? result.detections : []
  const thresholdPercent = Math.round(Number(confidence) * 100)

  const averageConfidence =
    detections.length > 0
      ? (
          (detections.reduce((sum, item) => sum + Number(item.confidence || 0), 0) /
            detections.length) *
          100
        ).toFixed(1)
      : null

  const isExportDisabled =
    reportLoading || csvLoading || loading || savingInspection

  return (
    <section
      className="space-y-6"
      aria-labelledby="inspection-results-heading"
    >
      {/* Header & Export Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div>
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Inspection Completed
            </span>
          </div>

          <h3
            id="inspection-results-heading"
            className="mt-1.5 text-2xl font-bold tracking-tight text-white"
          >
            Detection Results
          </h3>

          {savingInspection && (
            <p className="mt-2 flex items-center gap-2 text-xs text-cyan-300" role="status">
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              <span>Uploading images and saving inspection record...</span>
            </p>
          )}

          {saveMessage && (
            <p
              role="status"
              className={`mt-2 text-xs font-medium ${
                saveMessage.startsWith('Inspection saved')
                  ? 'text-emerald-400'
                  : 'text-amber-300'
              }`}
            >
              {saveMessage}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onDownloadReport}
            disabled={isExportDisabled}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {reportLoading ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download size={16} aria-hidden="true" />
                <span>Download PDF</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDownloadCsv}
            disabled={isExportDisabled}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {csvLoading ? (
              <>
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                <span>Exporting CSV...</span>
              </>
            ) : (
              <>
                <FileSpreadsheet size={16} aria-hidden="true" />
                <span>Export CSV</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            disabled={reportLoading || csvLoading || savingInspection}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>New Inspection</span>
          </button>
        </div>
      </div>

      {/* Outcome Banner (never claims zero detections prove a defect-free board) */}
      {totalDefects > 0 ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertTriangle
            size={19}
            className="mt-0.5 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-red-100">
              {totalDefects} potential {totalDefects === 1 ? 'defect' : 'defects'} detected at {thresholdPercent}% confidence threshold
            </p>
            <p className="mt-1 text-xs text-red-200/90">
              Review the localized bounding boxes and confidence scores below before approving this PCB.
            </p>
          </div>
        </div>
      ) : (
        <AlertBanner
          variant="info"
          title={`No defects detected at ${thresholdPercent}% confidence threshold`}
        >
          <p className="text-xs text-cyan-100/90">
            Zero model detections at this threshold do not guarantee that the PCB is completely
            defect-free. Inspect critical traces manually or lower the confidence threshold to check
            borderline predictions.
          </p>
        </AlertBanner>
      )}

      {/* Summary Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ResultMetricCard
          label="Total Detected Defects"
          value={totalDefects}
          tone={totalDefects > 0 ? 'text-red-400' : 'text-emerald-400'}
        />
        <ResultMetricCard
          label="Inference Time"
          value={`${Number(result.inference_time_ms ?? 0).toFixed(2)} ms`}
          tone="text-cyan-400"
        />
        <ResultMetricCard
          label="Image Dimensions"
          value={`${result.image_width} × ${result.image_height} px`}
          tone="text-slate-100"
        />
        <ResultMetricCard
          label="Average Confidence"
          value={averageConfidence !== null ? `${averageConfidence}%` : 'N/A'}
          tone="text-cyan-400"
        />
      </div>

      {/* Side-by-Side Images */}
      <div className="grid gap-5 lg:grid-cols-2">
        <ImagePanel
          title="Original PCB Image"
          subtitle={`${result.image_width} × ${result.image_height} px`}
          image={originalPreview}
          onEnlarge={() =>
            setLightboxImage({
              src: originalPreview,
              title: 'Original PCB Image',
              subtitle: `${result.image_width} × ${result.image_height} px`,
            })
          }
        />

        <ImagePanel
          title="Annotated Detection Image"
          subtitle={`YOLOv8 Nano · Threshold ${thresholdPercent}%`}
          image={result.annotated_image}
          onEnlarge={() =>
            setLightboxImage({
              src: result.annotated_image,
              title: 'Annotated Detection Image',
              subtitle: `${totalDefects} detections · Threshold ${thresholdPercent}%`,
            })
          }
        />
      </div>

      {/* Defect Category Distribution */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-base font-semibold text-white">
              Defect Category Distribution
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Breakdown across all six supported PCB defect classes.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <Info size={14} aria-hidden="true" />
            <span>Exact model class counts</span>
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEFECT_TYPES.map((defect) => {
            const count = Number(defectCounts[defect] ?? 0)
            const share = totalDefects > 0 ? Math.round((count / totalDefects) * 100) : 0
            const meta = getDefectMeta(defect)

            return (
              <div
                key={defect}
                className="rounded-lg border border-slate-800 bg-slate-950 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <DefectBadge defectKey={defect} />
                  <span className="font-mono text-xl font-bold text-white">
                    {count}
                  </span>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${share}%`,
                      backgroundColor: meta.colorHex,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {share}% of detected defects
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Individual Detection Details */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="border-b border-slate-800 p-5">
          <h4 className="text-base font-semibold text-white">
            Individual Detection Details
          </h4>
          <p className="mt-0.5 text-xs text-slate-400">
            Detected defect class, model confidence score, and bounding box coordinates (X1, Y1 → X2, Y2).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="bg-slate-950 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="p-3.5">#</th>
                <th className="p-3.5">Defect Class</th>
                <th className="p-3.5">Confidence</th>
                <th className="p-3.5">Bounding Box Coordinates</th>
              </tr>
            </thead>

            <tbody>
              {detections.map((detection, index) => {
                const confidencePct = Number(detection.confidence || 0) * 100

                return (
                  <tr
                    key={`${detection.defect}-${index}`}
                    className="border-t border-slate-800/80"
                  >
                    <td className="p-3.5 font-mono text-xs text-slate-400">
                      {index + 1}
                    </td>

                    <td className="p-3.5">
                      <DefectBadge defectKey={detection.defect} showCode />
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-cyan-300">
                          {confidencePct.toFixed(2)}%
                        </span>
                        <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:block">
                          <div
                            className="h-full rounded-full bg-cyan-400"
                            style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="p-3.5 font-mono text-xs text-slate-300">
                      {formatCoordinates(detection.coordinates)}
                    </td>
                  </tr>
                )
              })}

              {detections.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="p-6 text-center text-sm text-slate-400"
                  >
                    No defects detected at the {thresholdPercent}% confidence threshold.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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

function ResultMetricCard({ label, value, tone }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className={`mt-2 font-mono text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  )
}

function ImagePanel({ title, subtitle, image, onEnlarge }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <ImageIcon size={17} className="shrink-0 text-cyan-400" aria-hidden="true" />
          <div className="min-w-0">
            <h4 className="truncate text-sm font-semibold text-white">{title}</h4>
            {subtitle && (
              <p className="truncate text-[11px] text-slate-400">{subtitle}</p>
            )}
          </div>
        </div>

        {image && (
          <button
            type="button"
            onClick={onEnlarge}
            aria-label={`Enlarge ${title}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-300"
          >
            <Maximize2 size={13} aria-hidden="true" />
            <span>Enlarge</span>
          </button>
        )}
      </div>

      <div className="flex min-h-64 items-center justify-center bg-[#060911] p-3">
        {image ? (
          <img
            src={image}
            alt={title}
            className="max-h-96 w-full object-contain"
          />
        ) : (
          <p className="text-sm text-slate-500">Image unavailable</p>
        )}
      </div>
    </div>
  )
}
