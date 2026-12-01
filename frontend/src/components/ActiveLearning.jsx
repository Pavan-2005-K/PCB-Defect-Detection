import { useState, useEffect, useRef, useCallback } from "react"
import {
  Microscope,
  CheckCircle2,
  AlertTriangle,
  CloseCircle,
  Edit,
  Search,
  LoaderCircle,
  Save,
  Image as ImageIcon,
  Export,
} from "lucide-react"

import { useAuth } from "../contexts/useAuth"
import { supabase } from "../lib/supabase"
import { useDebounce } from "../lib/hooks"
import { DEFECT_TYPES, getDefectMeta } from "../constants/defects"

import { ConfidenceSlider } from "./ConfidenceSlider"

export default function ActiveLearning() {
  const { user, session } = useAuth()

  // State for uncertain images
  const [uncertainImages, setUncertainImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // State for currently selected image
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePredictions, setImagePredictions] = useState([])
  const [userCorrections, setUserCorrections] = useState({
    added: [],
    removed: [],
    modified: [],
  })

  // Pagination state
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalImages, setTotalImages] = useState(0)

  // State for new annotation
  const [newAnnotationActive, setNewAnnotationActive] = useState(false)
  const [annotationImageId, setAnnotationImageId] = useState(null)

  // Debounced confidence
  const [confidence, setConfidence] = useState(0.25)

  // API URL
  const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

  // Fetch uncertain images from backend
  useEffect(() => {
    fetchUncertainImages()
  }, [])

  const fetchUncertainImages = async () => {
    setLoading(true)
    setError("")

    try {
      const response = await fetch(
        `${API_URL}/api/v1/annotations/status?min_count=50`,
        {
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        }
      )

      if (!response.ok) {
        throw new Error("Failed to fetch uncertain images")
      }

      const data = await response.json()
      // The status endpoint returns annotation count, not images directly
      // We need to query a different approach - let's use the model to predict on unlabeled images
      // For now, let's check if we have enough annotations to trigger retraining
      if (data.annotation_count >= 50) {
        setError(
          `✅ ${data.annotation_count} annotations accumulated - retraining ready! ${data.retrain_ready ? "Trigger retraining." : ""}`
        )
      } else {
        setError(
          `📊 ${data.annotation_count}/50 annotations accumulated. Need ${data.annotations_needed} more for retraining.`
        )
      }
      setTotalImages(data.annotation_count || 0)
    } catch (err) {
      console.error("Error fetching active learning status:", err)
      setError(
        err.message || "Unable to load active learning status."
      )
    } finally {
      setLoading(false)
    }
  }

  // Fetch uncertain images using model inference
  const fetchUncertainImagesFromModel = async () => {
    setLoading(true)
    setError("")

    try {
      // Call the backend to get uncertain images
      // This would need an endpoint that runs model inference on unlabeled data
      // For now, we'll show a message that this feature needs backend support
      const response = await fetch(
        `${API_URL}/api/v1/detect`, // We'll use detect endpoint with a test image
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${session?.access_token}`,
            "Content-Type": "multipart/form-data",
          },
          body: new FormData({
            // We need unlabeled images - this is a placeholder
            file: null,
            confidence: "0.25",
          }),
        }
      )

      // This is a placeholder - in a real implementation, there would be
      // an endpoint that runs inference on a set of unlabeled images
      // and returns uncertainty scores
      setLoading(false)
      setError(
        "Active learning inference endpoint not yet implemented. " +
          "Please ensure unlabeled images are available in the backend."
      )
    } catch (err) {
      console.error("Error fetching uncertain images:", err)
      setError(err.message || "Unable to load uncertain images.")
      setLoading(false)
    }
  }

  // Handle confidence threshold change
  const handleConfidenceChange = (value) => {
    setConfidence(value)
  }

  // Submit user corrections
  const handleSubmitCorrections = async () => {
    if (!selectedImage || !userCorrections.added.length && !userCorrections.removed.length) {
      setError("Please make at least one correction before submitting.")
      return
    }

    setLoading(true)
    setError("")

    try {
      const response = await fetch(`${API_URL}/api/v1/annotations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: new FormData({
          image_path: selectedImage.image_path,
          annotations: JSON.stringify({
            added: userCorrections.added,
            removed: userCorrections.removed,
            modified: userCorrections.modified,
          }),
          user_id: user?.id || "unknown",
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(
          errorData.detail || "Failed to submit corrections"
        )
      }

      const data = await response.json()
      setError(data.message || "Corrections submitted successfully!")

      // Reset corrections and fetch new batch
      setUserCorrections({
        added: [],
        removed: [],
        modified: [],
      })
      setSelectedImage(null)
      setImagePredictions([])

      // Fetch next batch
      await fetchUncertainImagesFromModel()
    } catch (err) {
      console.error("Error submitting corrections:", err)
      setError(err.message || "Failed to submit corrections.")
    } finally {
      setLoading(false)
    }
  }

  // Handle added bounding box change
  const handleAddedBoxChange = (index, field, value) => {
    setUserCorrections((prev) => {
      const added = [...prev.added]
      added[index][field] = value
      return { ...prev, added }
    })
  }

  // Handle remove bounding box toggle
  const handleRemoveToggle = (index) => {
    setUserCorrections((prev) => {
      const removed = [...prev.removed]
      removed[index] = !removed[index]
      return { ...prev, removed }
    })
  }

  // Format confidence to percentage
  const confidencePercent = Math.round(confidence * 100)

  // Get defect metadata
  const getDefectMeta = (defectKey) => {
    if (DEFECT_META[defectKey]) {
      return DEFECT_META[defectKey]
    }
    return {
      id: defectKey || "unknown",
      label: formatDefectName(defectKey),
      shortCode: "DF",
      category: "Unclassified",
      description: "Detected PCB surface anomaly.",
      colorHex: "#94a3b8",
      badgeClass: "border-slate-600 bg-slate-800 text-slate-200",
      dotClass: "bg-slate-400",
    }
  }

  // Format defect name
  const formatDefectName = (defectKey) => {
    if (!defectKey || typeof defectKey !== "string") {
      return "Unknown"
    }
    return defectKey
      .replaceAll("_", " ")
      .replace(/\b\w/g, (char) => char.toUpperCase())
  }

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="max-w-7xl mx-auto p-4">
        {/* Header */}
        <header className="border-b border-slate-800/95 bg-[#070b14]/95 p-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Microscope
                size={24}
                className="text-cyan-400"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white">
                  Active Learning Pipeline
                </h2>
                <p className="text-sm text-slate-400">
                  Improve model via uncertainty sampling and user corrections
                </p>
              </div>
            </div>

            {user?.email && (
              <span className="text-xs text-slate-400">{user.email}</span>
            )}
          </div>
        </header>

        {/* Status Section */}
        {loading ? (
          <div className="p-6 text-center">
            <LoaderCircle size={48} className="mx-auto animate-spin text-cyan-400" />
            <p className="mt-4 text-slate-400">Loading active learning pipeline...</p>
          </div>
        ) : error ? (
          <AlertBanner variant="error">{error}</AlertBanner>
        ) : (
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-sm text-slate-400">Annotations Accumulated</p>
                <p className="text-2xl font-bold text-cyan-400">
                  {totalImages}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-400">Retraining Threshold</p>
                <p className="text-2xl font-bold {
                  totalImages >= 50 ? "text-emerald-400" : "text-slate-400"
                }">
                  100
                </p>
              </div>
            </div>

            {totalImages >= 50 && (
              <div>
                <p className="text-sm text-slate-400 mb-2">
                  🎯 <strong>Retraining ready!</strong> {userCorrections.added.length} corrections pending
                </p>
                <button
                  onClick={handleSubmitCorrections}
                  disabled={userCorrections.added.length === 0}
                  className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
                  <Save size={14} aria-hidden="true" />
                  Trigger Retraining
                </button>
              </div>
            )}
          </div>
        )}

        {/* Image Review Section */}
        {selectedImage && imagePredictions.length > 0 ? (
          <div className="grid gap-6 mb-8">
            {/* Left: Annotated Image */}
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 lg:p-8">
              <div className="mb-4">
                <h3 className="text-base font-semibold text-white mb-2">
                  PCB Image: {selectedImage.filename}
                </h3>
                <p className="text-xs text-slate-400">
                  Current detections: {imagePredictions.length}
                  {imagePredictions.length > 0 && (
                    ` · Avg confidence: ${(
                      imagePredictions.reduce(
                        (sum, d) => sum + (d.confidence || 0),
                        0
                      ) /
                        imagePredictions.length
                    ) * 100
                  ).toFixed(1)}%`
                  )}
                </p>
              </div>

              <div className="relative">
                {/* Original image */}
                {selectedImage.originalPreview && (
                  <img
                    src={selectedImage.originalPreview}
                    alt={`PCB: ${selectedImage.filename}`}
                    className="w-full rounded-t-xl border-b border-slate-800 object-contain"
                    style={{ height: "400px" }}
                  />
                )}

                {/* Bounding boxes */}
                {imagePredictions.map((pred, predIndex) => {
                  const isRemoved =
                    userCorrections.removed?.includes(predIndex) || false

                  if (!isRemoved) {
                    const confidencePct = Math.round(pred.confidence * 100)
                    const meta = getDefectMeta(pred.defect)
                    const { x1, y1, x2, y2 } = pred.coordinates

                    return (
                      <div
                        key={predIndex}
                        className="absolute p-1 rounded-md cursor-pointer transition-colors"
                        style={{
                          left: `${x1 * 100}%`,
                          top: `${y1 * 100}%`,
                          width: `${(x2 - x1) * 100}%`,
                          height: `${(y2 - y1) * 100}%`,
                          borderColor: meta.dotClass,
                          backgroundColor: meta.bgColor || meta.colorHex,
                        }}
                        onClick={() => setUserCorrections((prev) => ({
                          ...prev,
                          removed: [...prev.removed, predIndex],
                        }))}
                        title="Remove this prediction (click again to restore)"
                      />
                    )
                  }
                  return null
                })}

                {/* User-added bounding boxes */}
                {userCorrections.added.length > 0 && (
                  <div className="absolute inset-0 grid grid-cols-2 gap-2">
                    {userCorrections.added.map((addedBox, boxIndex) => {
                      const meta = getDefectMeta(addedBox.defectKey || "mouse_bite")
                      const confidencePct = Math.round(addedBox.confidence * 100)

                      return (
                        <div
                          key={boxIndex}
                          className="relative rounded-md p-2 border dashed border-2"
                          style={{
                            borderColor: meta.badgeClass.match(/text-(\w+)/)?.[1] || "cyan",
                            backgroundColor: meta.bgColor || "cyan-500/10",
                          }}
                        >
                          <div
                            className="absolute inset-0 rounded-md"
                            style={{
                              backgroundColor: meta.colorHex || "cyan-400",
                              opacity: "0.3",
                            }}
                          />
                          <span
                            className="absolute -top-1 -right-1 text-xs font-medium"
                            style={{ color: "cyan-300" }}
                          >
                            {confidencePct}%
                          </span>
                          <span
                            className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs text-slate-300"
                          >
                            {addedBox.defectKey || "MB"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setUserCorrections((prev) => ({
                                ...prev,
                                removed: [...prev.removed, boxIndex + 100], // Use offset to distinguish from model predictions
                              }))
                            className="absolute top-1 right-1 text-xs text-red-400 hover:text-red-300"
                            title="Remove this box"
                          >
                            <CloseCircle size={12} aria-hidden="true" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Add new box form */}
                {newAnnotationActive && (
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-slate-800/90 p-4 rounded-xl max-w-md text-left">
                    <h4 className="text-sm font-medium text-white mb-3">
                      Add New Detection
                    </h4>

                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Defect Class
                        </label>
                        <select
                          ref="defectSelect"
                          onChange={(e) =>
                            setUserCorrections((prev) => ({
                              ...prev,
                              added: [
                                ...prev.added,
                                {
                                  defectKey: e.target.value,
                                  confidence: confidence,
                                },
                              ],
                            })}
                        >
                          <option value="mouse_bite">Mouse Bite</option>
                          <option value="spur">Spur</option>
                          <option value="missing_hole">Missing Hole</option>
                          <option value="short">Short</option>
                          <option value="open_circuit">Open Circuit</option>
                          <option value="spurious_copper">Spurious Copper</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Confidence
                        </label>
                        <input
                          type="range"
                          min="0.05"
                          max="0.95"
                          step="0.05"
                          value={confidence}
                          onChange={(e) => setConfidence(Number(e.target.value))}
                          className="w-full rounded-md border border-slate-700 bg-slate-950/70 p-1"
                        />
                        <span className="text-[11px] text-slate-400">
                          {Math.round(confidence * 100)}%
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setNewAnnotationActive(false)}
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-300">
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSubmitCorrections}
                        className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
                        <Save size={14} aria-hidden="true" />
                        Submit Correction
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setNewAnnotationActive(true)}
                  className="absolute right-3 top-3 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition hover:border-cyan-500/40 hover:text-cyan-300">
                <Edit size={14} aria-hidden="true" />
                <span>Add Annotation</span>
              </button>
            </div>

            {/* Right: Prediction Details */}
            <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900 p-6">
              <h3 className="text-base font-semibold text-white mb-4">
                Prediction Details
              </h3>

              {/* Model Predictions */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-950 text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Defect Class</th>
                      <th className="p-3">Confidence</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {imagePredictions.map((pred, index) => {
                      const confidencePct = Math.round(pred.confidence * 100)
                      const meta = getDefectMeta(pred.defect)
                      const isRemoved =
                        userCorrections.removed?.includes(index) || false

                      return (
                        <tr key={index} className="border-t border-slate-800/80">
                          <td className="p-3 font-mono text-xs text-slate-400">
                            {index + 1}
                          </td>

                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <DefectBadge defectKey={pred.defect} />
                              <span className="font-medium text-slate-200">
                                {formatDefectName(pred.defect)}
                              </span>
                            </div>
                          </td>

                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-cyan-300">
                                {confidencePct}%
                              </span>
                              <div
                                className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:block"
                              >
                                <div
                                  className="h-full rounded-full bg-cyan-400"
                                  style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          <td className="p-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setUserCorrections((prev) => ({
                                    ...prev,
                                    modified: [
                                      ...prev.modified,
                                      {
                                        index,
                                        newDefect: pred.defect,
                                      },
                                    ],
                                  }))
                                }
                                className="text-cyan-400 hover:text-cyan-300 text-xs"
                                title="Change class"
                              >
                                <Edit size={13} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setUserCorrections((prev) => ({
                                    ...prev,
                                    removed: [...prev.removed, index],
                                  }))
                                }
                                className="text-red-400 hover:text-red-300 text-xs"
                                title="Remove this prediction"
                              >
                                <CloseCircle size={13} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}

                    {imagePredictions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-6 text-center text-sm text-slate-400">
                          No predictions for this image at {confidencePercent}% threshold
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Correction Summary */}
              <div className="mt-6 pt-4 border-t border-slate-800/50">
                <h4 className="text-sm font-medium text-slate-400 mb-3">
                  Correction Summary
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-slate-400">Added:</p>
                    <p className="font-medium text-cyan-300">
                      {userCorrections.added.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Removed:</p>
                    <p className="font-medium text-red-400">
                      {userCorrections.removed.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Modified:</p>
                    <p className="font-medium text-emerald-400">
                      {userCorrections.modified.length}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : selectedImage && imagePredictions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-400">
              Upload or select an image first, or click "Fetch Uncertain Images" to
              start the active learning pipeline.
            </p>
          </div>
        ) : (
          <div className="p-8 text-center">
            <h2 className="text-2xl font-bold text-slate-400 mb-4">
              Active Learning Pipeline
            </h2>

            <p className="text-slate-500 mb-6">
              Select an image from the uncertain images list to begin review, or
              {" "}
              <button
                onClick={fetchUncertainImagesFromModel}
                className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400">
                <LoaderCircle size={16} className="animate-spin mr-2" />
                Fetch Uncertain Images
              </button>
            }
          </p>
        )}
      </div>
    </div>
  )
}

/* Helper component for defect badges */
function DefectBadge({
  defectKey,
  showCode = false,
}) {
  const meta = getDefectMeta(defectKey || "mouse_bite")

  return (
    <span
      className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
    >
      {defectKey?.replaceAll("_", " ") || "MB"}
      {showCode && <span className="text-[10px] opacity-60">({defectKey})</span>}
    </span>
  )
}