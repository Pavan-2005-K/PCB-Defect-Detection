import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  Activity,
  Cpu,
  FileImage,
  GitCompareArrows,
  History,
  LoaderCircle,
  LogOut,
  Maximize2,
  Microscope,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sliders,
  Upload,
  X,
} from 'lucide-react'

import { useAuth } from './contexts/useAuth'
import { supabase } from './lib/supabase'
import {
  formatFileSize,
  formatImageTypeLabel,
  validatePcbImageFile,
} from './utils/fileValidation'
import DefectReferenceSection from './components/DefectReferenceSection'
import ImageLightboxModal from './components/ImageLightboxModal'
import InspectionResults from './components/InspectionResults'
import { AlertBanner, LoadingPanel } from './components/StatusStates'

const InspectionHistory = lazy(() => import('./components/InspectionHistory'))
const InspectionAnalytics = lazy(() => import('./components/InspectionAnalytics'))
const InspectionComparison = lazy(() => import('./components/InspectionComparison'))

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: ScanSearch },
  { id: 'history', label: 'History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: Activity },
  { id: 'comparison', label: 'Comparison', icon: GitCompareArrows },
]

function App() {
  const { user, session, logout } = useAuth()
  const [activeTab, setActiveTab] = useState('dashboard')

  const fileInputRef = useRef(null)

  const [file, setFile] = useState(null)
  const [originalPreview, setOriginalPreview] = useState('')
  const [previewDimensions, setPreviewDimensions] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [confidence, setConfidence] = useState(0.25)

  const [loading, setLoading] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [savingInspection, setSavingInspection] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')

  const [error, setError] = useState('')
  const [logoutError, setLogoutError] = useState('')
  const [result, setResult] = useState(null)
  const [previewLightboxOpen, setPreviewLightboxOpen] = useState(false)

  // Revoke object URL on preview replacement or unmount without synchronous setState in effect.
  useEffect(() => {
    return () => {
      if (originalPreview) {
        URL.revokeObjectURL(originalPreview)
      }
    }
  }, [originalPreview])

  const getAuthHeaders = () => {
    if (!session?.access_token) {
      throw new Error('Your session has expired. Please sign in again.')
    }

    return {
      Authorization: `Bearer ${session.access_token}`,
    }
  }

  const applySelectedFile = (selectedFile) => {
    const validation = validatePcbImageFile(selectedFile)

    if (!validation.valid) {
      setError(validation.error)
      return false
    }

    const previewUrl = URL.createObjectURL(selectedFile)
    setFile(selectedFile)
    setOriginalPreview(previewUrl)
    setPreviewDimensions(null)
    setResult(null)
    setError('')
    setSaveMessage('')
    return true
  }

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    const ok = applySelectedFile(selectedFile)
    if (!ok) {
      event.target.value = ''
    }
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)

    const droppedFile = event.dataTransfer?.files?.[0]
    if (droppedFile) {
      applySelectedFile(droppedFile)
    }
  }

  const triggerFilePicker = () => {
    fileInputRef.current?.click()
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

    if (!supabase) {
      throw new Error('Supabase client is not configured.')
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
    setOriginalPreview('')
    setPreviewDimensions(null)
    setResult(null)
    setError('')
    setSaveMessage('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleLogout = async () => {
    setLogoutError('')
    try {
      await logout()
    } catch (err) {
      setLogoutError(err.message || 'Unable to sign out right now.')
    }
  }

  const thresholdPercent = Math.round(confidence * 100)

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#070b14]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2 text-cyan-400">
                <Microscope className="h-5 w-5" aria-hidden="true" />
              </div>

              <div>
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  PCB<span className="text-cyan-400">Vision</span>
                </h1>
                <p className="text-[11px] text-slate-400">
                  Defect Detection &amp; Localization
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              {user?.email && (
                <span className="hidden max-w-[140px] truncate text-xs text-slate-400 sm:inline">
                  {user.email}
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Primary navigation"
              className="grid w-full grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
            >
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition sm:text-sm ${
                      isActive
                        ? 'bg-cyan-500 font-semibold text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </nav>

            <div className="hidden items-center gap-3 border-l border-slate-800 pl-3 lg:flex">
              {user?.email && (
                <span
                  title={user.email}
                  className="max-w-[170px] truncate text-xs text-slate-400"
                >
                  {user.email}
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-6 sm:py-8">
        {logoutError && (
          <AlertBanner variant="error">{logoutError}</AlertBanner>
        )}

        {activeTab === 'dashboard' ? (
          <>
            {/* Page Heading */}
            <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <ScanSearch size={14} aria-hidden="true" />
                  <span>AI-Powered Quality Inspection</span>
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  PCB Defect Inspection Workspace
                </h2>

                <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-400">
                  Upload a printed circuit board image, configure the YOLOv8 Nano
                  confidence threshold, localize defects, and export engineering reports.
                </p>
              </div>
            </section>

            {/* System Overview Cards */}
            <section
              aria-label="Inspection system specifications"
              className="grid gap-4 sm:grid-cols-3"
            >
              <InfoCard
                icon={<Cpu size={18} aria-hidden="true" />}
                label="Detection Model"
                value="YOLOv8 Nano"
                detail="Multi-class object detector"
              />

              <InfoCard
                icon={<ShieldCheck size={18} aria-hidden="true" />}
                label="Supported Defects"
                value="6 Categories"
                detail="Mouse Bite to Spurious Copper"
              />

              <InfoCard
                icon={<Activity size={18} aria-hidden="true" />}
                label="Inference Engine"
                value="FastAPI + PyTorch"
                detail="Authenticated REST pipeline"
              />
            </section>

            {/* Upload and Detection Configuration */}
            <section className="grid gap-6 lg:grid-cols-5">
              {/* PCB Image Upload Card */}
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Upload className="text-cyan-400" size={18} aria-hidden="true" />
                    <h3 className="text-base font-semibold text-white sm:text-lg">
                      1. Upload PCB Image
                    </h3>
                  </div>

                  <span className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    JPG · PNG · WebP · Max 10 MB
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  id="pcb-file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-describedby="pcb-upload-constraints"
                />

                {!file ? (
                  <div
                    onDragEnter={handleDragOver}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`flex min-h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
                      isDragging
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-slate-700 bg-slate-950/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="mb-4 rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3.5 text-cyan-400">
                      <FileImage className="h-7 w-7" aria-hidden="true" />
                    </div>

                    <p className="text-sm font-semibold text-white sm:text-base">
                      {isDragging
                        ? 'Drop PCB image here'
                        : 'Drag and drop a PCB image here'}
                    </p>

                    <p
                      id="pcb-upload-constraints"
                      className="mt-1.5 text-xs text-slate-400 sm:text-sm"
                    >
                      Supported formats: JPG, PNG, or WebP up to 10 MB
                    </p>

                    <button
                      type="button"
                      onClick={triggerFilePicker}
                      className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                    >
                      <Upload size={15} aria-hidden="true" />
                      <span>Browse PCB Image</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[11px] font-semibold text-cyan-300">
                          {formatImageTypeLabel(file.type)}
                        </span>
                        <span className="text-xs text-slate-400">
                          Ready for inspection
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewLightboxOpen(true)}
                          aria-label="Enlarge uploaded PCB preview"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-300"
                        >
                          <Maximize2 size={12} aria-hidden="true" />
                          <span>Enlarge</span>
                        </button>

                        <button
                          type="button"
                          onClick={triggerFilePicker}
                          aria-label="Replace selected PCB image"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                        >
                          <RefreshCw size={12} aria-hidden="true" />
                          <span>Replace</span>
                        </button>

                        <button
                          type="button"
                          onClick={resetInspection}
                          aria-label="Remove selected PCB image"
                          className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
                        >
                          <X size={13} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex min-h-56 items-center justify-center bg-[#060911] p-3">
                      <img
                        src={originalPreview}
                        alt={`Selected PCB image: ${file.name}`}
                        onLoad={(event) => {
                          setPreviewDimensions({
                            width: event.currentTarget.naturalWidth,
                            height: event.currentTarget.naturalHeight,
                          })
                        }}
                        className="max-h-72 w-full object-contain"
                      />
                    </div>

                    <div className="grid gap-2 border-t border-slate-800 px-4 py-3 text-xs sm:grid-cols-3">
                      <div className="min-w-0 sm:col-span-2">
                        <span className="block text-[11px] text-slate-500">
                          File Name
                        </span>
                        <p
                          title={file.name}
                          className="truncate font-medium text-slate-100"
                        >
                          {file.name}
                        </p>
                      </div>

                      <div className="flex gap-4 sm:justify-end">
                        <div>
                          <span className="block text-[11px] text-slate-500">
                            Size
                          </span>
                          <span className="font-mono text-slate-200">
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                        {previewDimensions && (
                          <div>
                            <span className="block text-[11px] text-slate-500">
                              Dimensions
                            </span>
                            <span className="font-mono text-slate-200">
                              {previewDimensions.width} × {previewDimensions.height}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Detection Configuration Card */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900 p-5 sm:p-6 lg:col-span-2">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <Sliders className="text-cyan-400" size={18} aria-hidden="true" />
                    <h3 className="text-base font-semibold text-white sm:text-lg">
                      2. Detection Configuration
                    </h3>
                  </div>

                  <div className="mb-5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor="confidence-threshold-slider"
                        className="text-sm font-medium text-slate-200"
                      >
                        Confidence Threshold
                      </label>

                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-sm font-semibold text-cyan-300">
                          {thresholdPercent}%
                        </span>
                        <span className="font-mono text-xs text-slate-400">
                          ({confidence.toFixed(2)})
                        </span>
                      </div>
                    </div>

                    <input
                      id="confidence-threshold-slider"
                      type="range"
                      min="0.05"
                      max="0.95"
                      step="0.05"
                      value={confidence}
                      aria-describedby="confidence-threshold-help"
                      onChange={(e) => {
                        setConfidence(Number(e.target.value))
                        setResult(null)
                        setSaveMessage('')
                      }}
                      className="pcb-slider"
                    />

                    <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                      <span>5% (0.05) · More detections</span>
                      <span>95% (0.95) · Stricter</span>
                    </div>

                    <p
                      id="confidence-threshold-help"
                      className="mt-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-400"
                    >
                      Predictions below <strong className="text-slate-200">{thresholdPercent}%</strong>{' '}
                      confidence are filtered out. Lower thresholds detect subtle anomalies; higher
                      thresholds reduce false alarms. Default is 25% (0.25).
                    </p>
                  </div>

                  <div className="mb-5 rounded-xl border border-slate-800 bg-slate-950 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Active Model Profile
                    </p>

                    <dl className="mt-2.5 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Architecture</dt>
                        <dd className="font-medium text-slate-200">YOLOv8</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Model Variant</dt>
                        <dd className="font-medium text-slate-200">Nano (best.pt)</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Defect Classes</dt>
                        <dd className="font-medium text-slate-200">6 Categories</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={handleDetection}
                    disabled={
                      !file || loading || reportLoading || csvLoading || savingInspection
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {loading ? (
                      <>
                        <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />
                        <span>Inspecting PCB...</span>
                      </>
                    ) : (
                      <>
                        <ScanSearch size={18} aria-hidden="true" />
                        <span>
                          {file ? 'Detect Defects' : 'Upload Image to Inspect'}
                        </span>
                      </>
                    )}
                  </button>

                  {error && (
                    <AlertBanner variant="error" className="mt-4">
                      {error}
                    </AlertBanner>
                  )}
                </div>
              </div>
            </section>

            {/* Detection Results */}
            <InspectionResults
              result={result}
              originalPreview={originalPreview}
              confidence={confidence}
              savingInspection={savingInspection}
              saveMessage={saveMessage}
              reportLoading={reportLoading}
              csvLoading={csvLoading}
              loading={loading}
              onDownloadReport={handleDownloadReport}
              onDownloadCsv={handleDownloadCsv}
              onReset={resetInspection}
            />

            {/* Defect Class Reference */}
            <DefectReferenceSection />
          </>
        ) : activeTab === 'history' ? (
          <Suspense fallback={<LoadingPanel message="Loading Inspection History..." />}>
            <InspectionHistory />
          </Suspense>
        ) : activeTab === 'analytics' ? (
          <Suspense fallback={<LoadingPanel message="Loading Inspection Analytics..." />}>
            <InspectionAnalytics />
          </Suspense>
        ) : (
          <Suspense fallback={<LoadingPanel message="Loading Inspection Comparison..." />}>
            <InspectionComparison />
          </Suspense>
        )}

        {/* Footer */}
        <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-400">
          PCBVision · YOLOv8 Nano · AI-Based PCB Defect Detection &amp; Localization
        </footer>
      </main>

      <ImageLightboxModal
        isOpen={previewLightboxOpen}
        imageSrc={originalPreview}
        title={file ? `Uploaded PCB: ${file.name}` : 'Uploaded PCB Preview'}
        subtitle={
          file
            ? `${formatImageTypeLabel(file.type)} · ${formatFileSize(file.size)}${
                previewDimensions
                  ? ` · ${previewDimensions.width} × ${previewDimensions.height} px`
                  : ''
              }`
            : ''
        }
        onClose={() => setPreviewLightboxOpen(false)}
      />
    </div>
  )
}

function InfoCard({ icon, label, value, detail }) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-2.5 text-cyan-400">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-white sm:text-base">
          {value}
        </p>
        {detail && <p className="truncate text-[11px] text-slate-500">{detail}</p>}
      </div>
    </div>
  )
}

export default App
