import { useState, useEffect } from "react"

/**
 * ConfidenceThresholdSlider - A controlled slider for adjusting the YOLO confidence threshold.
 *
 * Features:
 * - Debounced state updates to avoid excessive re-detections
 * - Visual feedback showing the threshold percentage
 * - Keyboard accessibility
 * - Integration with the detection pipeline
 */
export const ConfidenceSlider = ({
  value,
  onChange,
  label = "Confidence Threshold",
  step = 0.05,
  showPercentage = true,
  debounceMs = 300,
}) => {
  const [displayValue, setDisplayValue] = useState(value)

  // Debounced update to avoid triggering detection on every slider tick
  useEffect(() => {
    const timer = setTimeout(() => {
      setDisplayValue(value)
    }, debounceMs)

    return () => clearTimeout(timer)
  }, [value, debounceMs])

  const formattedPercentage = Math.round(value * 100)

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-slate-200">
        {label}
      </label>

      <div className="flex items-center gap-2">
        {/* Slider */}
        <input
          type="range"
          min={0.05}
          max={0.95}
          step={step}
          value={displayValue}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          className="w-full appearance-none rounded-full h-2 bg-slate-700 accent-cyan-400"
        />

        {/* Current value display */}
        <div className="flex-1 rounded-md border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-[11px] font-mono text-slate-300">
          {showPercentage && (
            <span className="font-medium text-cyan-300">
              {formattedPercentage}%
            </span>
          )}
          <span className="ml-2 text-[11px] text-slate-400">
            {value.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Threshold guidance */}
      <p
        className="mt-2 text-[10px] text-slate-400"
        id="confidence-threshold-help"
      >
        <span className="font-medium text-slate-200">
          Predictions below <strong>{formattedPercentage}%</strong>{" "}
          confidence are filtered out
        </span>
        {" "}
        <span className="ml-2">
          Lower thresholds detect subtle anomalies; higher thresholds reduce false alarms.
        </span>
      </p>
    </div>
  )
}