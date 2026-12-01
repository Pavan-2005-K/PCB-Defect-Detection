import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import InspectionResults from '../InspectionResults'

const BASE_RESULT = {
  image_width: 640,
  image_height: 480,
  inference_time_ms: 41.25,
  total_defects: 2,
  defect_counts: {
    mouse_bite: 1,
    spur: 0,
    missing_hole: 1,
    short: 0,
    open_circuit: 0,
    spurious_copper: 0,
  },
  detections: [
    {
      class_id: 0,
      defect: 'mouse_bite',
      confidence: 0.912,
      coordinates: { x1: 10, y1: 20, x2: 50, y2: 60 },
    },
    {
      class_id: 2,
      defect: 'missing_hole',
      confidence: 0.856,
      coordinates: { x1: 120, y1: 140, x2: 160, y2: 180 },
    },
  ],
  annotated_image: 'data:image/jpeg;base64,ZmFrZQ==',
}

describe('InspectionResults rendering', () => {
  it('renders detection metrics, formatted coordinates, and export controls', () => {
    const onDownloadReport = vi.fn()
    const onDownloadCsv = vi.fn()
    const onReset = vi.fn()

    render(
      <InspectionResults
        result={BASE_RESULT}
        originalPreview="blob:http://localhost/orig"
        confidence={0.25}
        savingInspection={false}
        saveMessage="Inspection saved to your history."
        reportLoading={false}
        csvLoading={false}
        loading={false}
        onDownloadReport={onDownloadReport}
        onDownloadCsv={onDownloadCsv}
        onReset={onReset}
      />
    )

    expect(screen.getByText('Detection Results')).toBeInTheDocument()
    expect(screen.getByText('41.25 ms')).toBeInTheDocument()
    expect(screen.getAllByText('640 × 480 px').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('88.4%')).toBeInTheDocument()
    expect(screen.getByText('91.20%')).toBeInTheDocument()
    expect(screen.getByText('X1: 10.0, Y1: 20.0 → X2: 50.0, Y2: 60.0')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Download PDF/i }))
    expect(onDownloadReport).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Export CSV/i }))
    expect(onDownloadCsv).toHaveBeenCalledTimes(1)
  })

  it('opens and closes enlarged image modal on Escape key', () => {
    render(
      <InspectionResults
        result={BASE_RESULT}
        originalPreview="blob:http://localhost/orig"
        confidence={0.25}
        savingInspection={false}
        saveMessage=""
        reportLoading={false}
        csvLoading={false}
        loading={false}
        onDownloadReport={vi.fn()}
        onDownloadCsv={vi.fn()}
        onReset={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Enlarge Annotated Detection Image/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('displays explicit disclaimer for zero-defect results', () => {
    render(
      <InspectionResults
        result={{
          ...BASE_RESULT,
          total_defects: 0,
          defect_counts: {},
          detections: [],
        }}
        originalPreview="blob:http://localhost/orig"
        confidence={0.25}
        savingInspection={false}
        saveMessage=""
        reportLoading={false}
        csvLoading={false}
        loading={false}
        onDownloadReport={vi.fn()}
        onDownloadCsv={vi.fn()}
        onReset={vi.fn()}
      />
    )

    expect(
      screen.getByText(/Zero model detections at this threshold do not guarantee that the PCB is completely defect-free/i)
    ).toBeInTheDocument()
  })
})
