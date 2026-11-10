import { useEffect, useState } from 'react'
import {
  Activity,
  History,
  GitCompareArrows,
  AlertCircle,
  CheckCircle2,
  Cpu,
  Download,
  FileImage,
  FileSpreadsheet,
  Image as ImageIcon,
  LoaderCircle,
  Microscope,
  ScanSearch,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'

import { useAuth } from './contexts/AuthContext'
import { supabase } from './lib/supabase'
import InspectionHistory from './components/InspectionHistory'
import InspectionAnalytics from './components/InspectionAnalytics'
import InspectionComparison from './components/InspectionComparison'

const API_URL = 'http://127.0.0.1:8000'

const DEFECT_TYPES = [
  'mouse_bite',
  'spur',
  'missing_hole',
  'short',
  'open_circuit',
  'spurious_copper',
]

function App() {
  const { user, session } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')

  const getAuthHeaders = () => {
    if (!session?.access_token) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    return {
      Authorization: `Bearer ${session.access_token}`,
    }
  }

  const [file, setFile] = useState(null)
  const [originalPreview, setOriginalPreview] = useState('')
  const [confidence, setConfidence] = useState(0.25)

  const [loading, setLoading] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [savingInspection, setSavingInspection] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')

  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (!file) {
      setOriginalPreview('')
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setOriginalPreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [file])

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0]

    if (!selectedFile) return

    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(
        selectedFile.type
      )
    ) {
      setError('Please select a JPG, PNG, or WebP image.')
      event.target.value = ''
      return
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('Image size must be less than 10 MB.')
      event.target.value = ''
      return
    }

    setFile(selectedFile)
    setResult(null)
    setError('')
    setSaveMessage('')
  }

  const getErrorMessage = (responseData, fallback) => {
    const detail = responseData?.detail

    if (Array.isArray(detail)) {
      return detail
        .map((item) => item.msg || JSON.stringify(item))
        .join(', ')
    }

    if (typeof detail === 'string') {
      return detail
    }

    return responseData?.message || fallback
  }

  const getConnectionError = (err, fallback) => {
    if (err.message === 'Failed to fetch') {
      return 'Cannot connect to the backend. Make sure FastAPI is running on port 8000.'
    }

    return err.message || fallback
  }

  const saveInspection = async (inspectionResult) => {
    if (!user?.id) {
      throw new Error('You must be signed in to save an inspection.')
    }

    if (!inspectionResult?.annotated_image) {
      throw new Error('Annotated image is missing.')
    }

    setSavingInspection(true)
    setSaveMessage('')

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'

    const originalPath = `${user.id}/${timestamp}-original.${extension}`

    let annotatedPath = null

    try {
      const annotatedResponse = await fetch(
        inspectionResult.annotated_image
      )

      if (!annotatedResponse.ok) {
        throw new Error('Could not prepare annotated image.')
      }

      const annotatedBlob = await annotatedResponse.blob()

      const annotatedExtension = annotatedBlob.type.includes('png')
        ? 'png'
        : 'jpg'

      annotatedPath = `${user.id}/${timestamp}-annotated.${annotatedExtension}`

      const { error: originalError } = await supabase.storage
        .from('pcb-inspections')
        .upload(originalPath, file, {
          contentType: file.type || 'image/jpeg',
          upsert: false,
        })

      if (originalError) throw originalError

      const { error: annotatedError } = await supabase.storage
        .from('pcb-inspections')
        .upload(annotatedPath, annotatedBlob, {
          contentType: annotatedBlob.type || 'image/jpeg',
          upsert: false,
        })

      if (annotatedError) throw annotatedError

      const { error: databaseError } = await supabase
        .from('inspections')
        .insert({
          user_id: user.id,
          original_image_path: originalPath,
          annotated_image_path: annotatedPath,
          image_width: inspectionResult.image_width,
          image_height: inspectionResult.image_height,
          model_name: 'YOLOv8 Nano',
          confidence_threshold: confidence,
          inference_time_ms: inspectionResult.inference_time_ms,
          total_defects: inspectionResult.total_defects,
          defect_counts: inspectionResult.defect_counts || {},
          detections: inspectionResult.detections || [],
        })

      if (databaseError) throw databaseError

      setSaveMessage('Inspection saved to your history.')
    } catch (saveError) {
      const uploadedPaths = [originalPath, annotatedPath].filter(Boolean)

      const { error: cleanupError } = await supabase.storage
        .from('pcb-inspections')
        .remove(uploadedPaths)

      if (cleanupError) {
        console.error('Storage cleanup error:', cleanupError.message)
      }

      throw saveError
    } finally {
      setSavingInspection(false)
    }
  }

  const handleDetection = async () => {
    if (!file) {
      setError('Please upload a PCB image first.')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)
    setSaveMessage('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(
        `${API_URL}/api/v1/detect?confidence=${confidence}`,
        {
          method: 'POST',
          headers: getAuthHeaders(),
          body: formData,
        }
      )

      let responseData

      try {
        responseData = await response.json()
      } catch {
        throw new Error('The backend returned an invalid response.')
      }

      if (!response.ok || !responseData.success) {
        throw new Error(
          getErrorMessage(responseData, 'Detection failed.')
        )
      }

      if (!responseData.data) {
        throw new Error(
          'Detection response does not contain result data.'
        )
      }

      setResult(responseData.data)

      try {
        await saveInspection(responseData.data)
      } catch (saveError) {
        console.error('Inspection save error:', saveError)

        setSaveMessage(
          `Detection succeeded, but saving failed: ${
            saveError.message || 'Unknown storage error'
          }`
        )
      }
    } catch (err) {
      console.error('Detection error:', err)

      setError(
        getConnectionError(
          err,
          'Something went wrong during detection.'
        )
      )
    } finally {
      setLoading(false)
    }
  }

  const downloadBlob = (blob, filename) => {
    if (!blob || blob.size === 0) {
      throw new Error('The generated file is empty.')
    }

    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = downloadUrl
    link.download = filename

    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => {
      URL.revokeObjectURL(downloadUrl)
    }, 1000)
  }

  const handleDownloadReport = async () => {
    if (!file || !result) {
      setError('Please upload an image and complete detection first.')
      return
    }

    setReportLoading(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(
        `${API_URL}/api/v1/report?confidence=${confidence}`,
        {
          method: 'POST',
          headers: getAuthHeaders(),
          body: formData,
        }
      )

      if (!response.ok) {
        let responseData = {}

        try {
          responseData = await response.json()
        } catch {
          // Keep the default error message.
        }

        throw new Error(
          getErrorMessage(
            responseData,
            'Failed to generate PDF report.'
          )
        )
      }

      const blob = await response.blob()

      if (
        blob.type &&
        !blob.type.toLowerCase().includes('pdf') &&
        blob.type !== 'application/octet-stream'
      ) {
        throw new Error('The backend did not return a PDF file.')
      }

      downloadBlob(blob, 'PCB_Inspection_Report.pdf')
    } catch (err) {
      console.error('PDF report error:', err)

      setError(
        getConnectionError(
          err,
          'Unable to generate the PDF report.'
        )
      )
    } finally {
      setReportLoading(false)
    }
  }

  const handleDownloadCsv = async () => {
    if (!file || !result) {
      setError('Please upload an image and complete detection first.')
      return
    }

    setCsvLoading(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(
        `${API_URL}/api/v1/report/csv?confidence=${confidence}`,
        {
          method: 'POST',
          headers: getAuthHeaders(),
          body: formData,
        }
      )

      if (!response.ok) {
        let responseData = {}

        try {
          responseData = await response.json()
        } catch {
          // Keep the default error message.
        }

        throw new Error(
          getErrorMessage(
            responseData,
            'Failed to export CSV report.'
          )
        )
      }

      const blob = await response.blob()

      downloadBlob(blob, 'PCB_Inspection_Report.csv')
    } catch (err) {
      console.error('CSV export error:', err)

      setError(
        getConnectionError(
          err,
          'Unable to export the CSV report.'
        )
      )
    } finally {
      setCsvLoading(false)
    }
  }

  const resetInspection = () => {
    setFile(null)
    setResult(null)
    setError('')
    setSaveMessage('')
  }

  const defectCounts = result?.defect_counts || {}

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">

      {/* Navigation */}
      <header className="border-b border-slate-800 bg-slate-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-cyan-500/10 p-2.5">
              <Microscope className="h-6 w-6 text-cyan-400" />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-wide">
                PCB<span className="text-cyan-400">Vision</span>
              </h1>

              <p className="text-xs text-slate-500">
                Defect Detection System
              </p>
            </div>
          </div>

          {/* Dashboard, History, Analytics and Comparison navigation */}
          <nav className="flex items-center gap-2">

            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                activeTab === 'dashboard'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <ScanSearch size={16} />
              Dashboard
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                activeTab === 'history'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <History size={16} />
              History
            </button>

            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                activeTab === 'analytics'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Activity size={16} />
              Analytics
            </button>

            <button
              onClick={() => setActiveTab('comparison')}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                activeTab === 'comparison'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <GitCompareArrows size={16} />
              Comparison
            </button>

          </nav>

        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-5 py-8">

        {activeTab === 'dashboard' ? (
          <>

            {/* Page heading */}
            <section>
              <div className="mb-2 flex items-center gap-2 text-sm text-cyan-400">
                <ScanSearch size={16} />
                <span>AI POWERED QUALITY INSPECTION</span>
              </div>

              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                PCB Defect Inspection
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Upload a printed circuit board image and use the YOLOv8 Nano
                model to identify and localize manufacturing defects.
              </p>
            </section>

            {/* Model information */}
            <section className="grid gap-4 sm:grid-cols-3">

              <InfoCard
                icon={<Cpu />}
                label="Detection Model"
                value="YOLOv8 Nano"
              />

              <InfoCard
                icon={<ShieldCheck />}
                label="Supported Defects"
                value="6 Categories"
              />

              <InfoCard
                icon={<Activity />}
                label="Backend"
                value="FastAPI"
              />

            </section>

            {/* Upload and detection settings */}
            <section className="grid gap-6 lg:grid-cols-5">

              {/* Image upload */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 lg:col-span-3">

                <div className="mb-5 flex items-center gap-2">
                  <Upload className="text-cyan-400" size={20} />

                  <h3 className="text-lg font-semibold">
                    Upload PCB Image
                  </h3>
                </div>

                {!file ? (
                  <label className="flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-6 text-center transition hover:border-cyan-500">

                    <div className="mb-4 rounded-full bg-cyan-500/10 p-4">
                      <FileImage className="h-8 w-8 text-cyan-400" />
                    </div>

                    <p className="font-medium">
                      Click to upload PCB image
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      JPG, PNG or WebP · Maximum 10 MB
                    </p>

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                  </label>
                ) : (

                  <div className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950">

                    <button
                      onClick={resetInspection}
                      className="absolute right-3 top-3 z-10 rounded-lg bg-slate-900/90 p-2 text-slate-300 hover:text-red-400"
                      title="Remove image"
                    >
                      <X size={18} />
                    </button>

                    <img
                      src={originalPreview}
                      alt="Uploaded PCB"
                      className="max-h-80 w-full object-contain"
                    />

                    <div className="border-t border-slate-800 p-3">
                      <p className="truncate text-sm font-medium">
                        {file.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>

                  </div>
                )}

              </div>

              {/* Detection settings */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 lg:col-span-2">

                <h3 className="mb-5 text-lg font-semibold">
                  Detection Settings
                </h3>

                <div className="mb-6">

                  <div className="mb-3 flex items-center justify-between">

                    <label className="text-sm text-slate-400">
                      Confidence Threshold
                    </label>

                    <span className="rounded-lg bg-cyan-500/10 px-3 py-1 text-sm font-semibold text-cyan-400">
                      {confidence.toFixed(2)}
                    </span>

                  </div>

                  <input
                    type="range"
                    min="0.05"
                    max="0.95"
                    step="0.05"
                    value={confidence}
                    onChange={(e) => {
                      setConfidence(Number(e.target.value))
                      setResult(null)
                      setSaveMessage('')
                    }}
                    className="w-full accent-cyan-400"
                  />

                  <div className="mt-2 flex justify-between text-xs text-slate-500">
                    <span>0.05 · More detections</span>
                    <span>0.95 · Higher confidence</span>
                  </div>

                </div>

                <div className="mb-6 rounded-xl border border-slate-800 bg-slate-950 p-4">

                  <p className="text-sm font-medium">
                    Model Information
                  </p>

                  <div className="mt-3 space-y-2 text-sm text-slate-400">

                    <div className="flex justify-between">
                      <span>Architecture</span>
                      <span className="text-slate-200">YOLOv8</span>
                    </div>

                    <div className="flex justify-between">
                      <span>Model variant</span>
                      <span className="text-slate-200">Nano</span>
                    </div>

                    <div className="flex justify-between">
                      <span>Classes</span>
                      <span className="text-slate-200">6</span>
                    </div>

                  </div>
                </div>

                <button
                  onClick={handleDetection}
                  disabled={!file || loading || reportLoading || csvLoading || savingInspection}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
                >

                  {loading ? (
                    <>
                      <LoaderCircle className="animate-spin" size={19} />
                      Inspecting PCB...
                    </>
                  ) : (
                    <>
                      <ScanSearch size={19} />
                      Detect Defects
                    </>
                  )}

                </button>

                {error && (
                  <div className="mt-4 flex gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                    <AlertCircle size={18} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

              </div>

            </section>

            {/* Detection results */}
            {result && (

              <section className="space-y-6">

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <div>
                    <div className="flex items-center gap-2 text-emerald-400">
                      <CheckCircle2 size={20} />

                      <span className="text-sm font-medium">
                        Inspection completed
                      </span>
                    </div>

                    <h3 className="mt-2 text-2xl font-bold">
                      Detection Results
                    </h3>

                    {savingInspection && (
                      <p className="mt-2 text-sm text-cyan-400">
                        Uploading images and saving inspection history...
                      </p>
                    )}

                    {saveMessage && (
                      <p
                        className={`mt-2 text-sm ${
                          saveMessage.startsWith('Inspection saved')
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {saveMessage}
                      </p>
                    )}

                  </div>

                  <div className="flex flex-wrap gap-3">

                    <button
                      onClick={handleDownloadReport}
                      disabled={reportLoading || csvLoading || loading || savingInspection}
                      className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {reportLoading ? (
                        <>
                          <LoaderCircle size={17} className="animate-spin" />
                          Generating PDF...
                        </>
                      ) : (
                        <>
                          <Download size={17} />
                          Download PDF
                        </>
                      )}
                    </button>

                    <button
                      onClick={handleDownloadCsv}
                      disabled={csvLoading || reportLoading || loading || savingInspection}
                      className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-400 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {csvLoading ? (
                        <>
                          <LoaderCircle size={17} className="animate-spin" />
                          Exporting CSV...
                        </>
                      ) : (
                        <>
                          <FileSpreadsheet size={17} />
                          Export CSV
                        </>
                      )}
                    </button>

                    <button
                      onClick={resetInspection}
                      disabled={reportLoading || csvLoading || savingInspection}
                      className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:border-cyan-400 disabled:opacity-50"
                    >
                      New Inspection
                    </button>

                  </div>

                </div>

                {/* Summary cards */}
                <div className="grid gap-4 sm:grid-cols-3">

                  <ResultCard
                    label="Total Defects"
                    value={result.total_defects ?? 0}
                  />

                  <ResultCard
                    label="Inference Time"
                    value={`${Number(result.inference_time_ms ?? 0).toFixed(2)} ms`}
                  />

                  <ResultCard
                    label="Image Dimensions"
                    value={`${result.image_width} × ${result.image_height}`}
                  />

                </div>

                {/* Image comparison */}
                <div className="grid gap-6 lg:grid-cols-2">

                  <ImagePanel
                    title="Original Image"
                    image={originalPreview}
                  />

                  <ImagePanel
                    title="Annotated Detection Image"
                    image={result.annotated_image}
                  />

                </div>

                {/* Defect distribution */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">

                  <h3 className="mb-5 text-lg font-semibold">
                    Defect Distribution
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

                    {DEFECT_TYPES.map((defect) => (

                      <div
                        key={defect}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                      >

                        <p className="text-sm capitalize text-slate-400">
                          {defect.replaceAll('_', ' ')}
                        </p>

                        <p className="mt-2 text-2xl font-bold text-cyan-400">
                          {defectCounts[defect] ?? 0}
                        </p>

                      </div>
                    ))}

                  </div>

                </div>

                {/* Individual detection details */}
                <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">

                  <div className="border-b border-slate-800 p-5">

                    <h3 className="font-semibold">
                      Individual Detections
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Defect class, confidence and bounding box coordinates.
                    </p>

                  </div>

                  <div className="overflow-x-auto">

                    <table className="w-full text-left text-sm">

                      <thead className="bg-slate-950 text-slate-400">
                        <tr>
                          <th className="p-4">#</th>
                          <th className="p-4">Defect</th>
                          <th className="p-4">Confidence</th>
                          <th className="p-4">Coordinates</th>
                        </tr>
                      </thead>

                      <tbody>

                        {(result.detections || []).map((detection, index) => (

                          <tr
                            key={index}
                            className="border-t border-slate-800"
                          >

                            <td className="p-4 text-slate-500">
                              {index + 1}
                            </td>

                            <td className="p-4 font-medium capitalize text-slate-200">
                              {(detection.defect || 'Unknown').replaceAll('_', ' ')}
                            </td>

                            <td className="p-4 text-cyan-400">
                              {(Number(detection.confidence) * 100).toFixed(2)}%
                            </td>

                            <td className="p-4 text-xs text-slate-400">
                              {JSON.stringify(detection.coordinates)}
                            </td>

                          </tr>

                        ))}

                        {(!result.detections ||
                          result.detections.length === 0) && (

                          <tr>
                            <td
                              colSpan="4"
                              className="p-6 text-center text-slate-500"
                            >
                              No defects detected at this confidence threshold.
                            </td>
                          </tr>

                        )}

                      </tbody>

                    </table>

                  </div>

                </div>

              </section>

            )}

          </>
        ) : activeTab === 'history' ? (
          <InspectionHistory />
        ) : activeTab === 'analytics' ? (
          <InspectionAnalytics />
        ) : (
          <InspectionComparison />
        )}

        {/* Footer */}
        <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
          PCBVision · YOLOv8 Nano · AI-Based PCB Quality Inspection
        </footer>

      </main>
    </div>
  )
}

// Information card component.
function InfoCard({ icon, label, value }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
        {icon}
      </div>

      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 font-semibold">{value}</p>
      </div>

    </div>
  )
}

// Result summary card component.
function ResultCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <p className="text-sm text-slate-400">{label}</p>

      <p className="mt-2 text-2xl font-bold text-cyan-400">
        {value}
      </p>

    </div>
  )
}

// Image display component.
function ImagePanel({ title, image }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">

      <div className="flex items-center gap-2 border-b border-slate-800 p-4">
        <ImageIcon size={18} className="text-cyan-400" />
        <h4 className="font-semibold">{title}</h4>
      </div>

      <div className="flex min-h-64 items-center justify-center bg-slate-950 p-3">

        {image ? (
          <img
            src={image}
            alt={title}
            className="max-h-96 w-full object-contain"
          />
        ) : (
          <p className="text-sm text-slate-500">
            Image unavailable
          </p>
        )}

      </div>

    </div>
  )
}

export default App