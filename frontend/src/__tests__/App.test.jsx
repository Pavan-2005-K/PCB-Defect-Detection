import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../contexts/authContextObject'

vi.mock('../lib/supabase', () => ({
  supabaseConfigError: null,
  supabase: {
    storage: {
      from: () => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        remove: vi.fn().mockResolvedValue({ error: null }),
      }),
    },
    from: () => ({
      insert: vi.fn().mockResolvedValue({ error: null }),
    }),
  },
}))

import App from '../App'

function renderApp() {
  const authValue = {
    user: { id: 'user-123', email: 'inspector@pcbvision.test' },
    session: { access_token: 'mock-jwt-token' },
    loading: false,
    configError: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    isAuthenticated: true,
  }

  return render(
    <AuthContext.Provider value={authValue}>
      <App />
    </AuthContext.Provider>
  )
}

describe('App dashboard upload, threshold, and API contract', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:http://localhost/pcb-preview')
    globalThis.URL.revokeObjectURL = vi.fn()
  })

  it('defaults confidence threshold to 0.25 (25%) and marks Dashboard active', () => {
    renderApp()

    const dashboardBtn = screen.getByRole('button', { name: /Dashboard/i })
    expect(dashboardBtn).toHaveAttribute('aria-current', 'page')

    const slider = screen.getByLabelText(/Confidence Threshold/i)
    expect(slider).toHaveValue('0.25')
    expect(screen.getAllByText('25%').length).toBeGreaterThanOrEqual(1)
  })

  it('rejects unsupported file formats and oversized files with clear error messages', () => {
    renderApp()

    const fileInput = document.getElementById('pcb-file-input')
    const badFile = new File(['abc'], 'notes.txt', { type: 'text/plain' })

    fireEvent.change(fileInput, { target: { files: [badFile] } })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please select a JPG, PNG, or WebP image.'
    )

    const oversizedFile = new File(['x'], 'large_pcb.png', { type: 'image/png' })
    Object.defineProperty(oversizedFile, 'size', { value: 11 * 1024 * 1024 })
    fireEvent.change(fileInput, { target: { files: [oversizedFile] } })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Image size must be less than 10 MB.'
    )
  })

  it('submits valid PCB image to /api/v1/detect with exact confidence parameter', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => {
      if (String(url).startsWith('data:image/')) {
        return {
          ok: true,
          blob: async () => new Blob(['img'], { type: 'image/jpeg' }),
        }
      }

      return {
        ok: true,
        json: async () => ({
          success: true,
          message: 'PCB inspection completed successfully',
          data: {
            image_width: 640,
            image_height: 480,
            inference_time_ms: 35.1,
            total_defects: 1,
            defect_counts: { spur: 1 },
            detections: [
              {
                class_id: 1,
                defect: 'spur',
                confidence: 0.88,
                coordinates: { x1: 12, y1: 15, x2: 40, y2: 45 },
              },
            ],
            annotated_image: 'data:image/jpeg;base64,ZmFrZQ==',
          },
        }),
      }
    })
    globalThis.fetch = fetchMock

    renderApp()

    const fileInput = document.getElementById('pcb-file-input')
    const validFile = new File(['pcb-bytes'], 'board_sample.png', {
      type: 'image/png',
    })
    fireEvent.change(fileInput, { target: { files: [validFile] } })

    expect(screen.getByText('board_sample.png')).toBeInTheDocument()

    const detectButton = screen.getByRole('button', { name: /Detect Defects/i })
    fireEvent.click(detectButton)

    await waitFor(() => {
      expect(screen.getByText('Detection Results')).toBeInTheDocument()
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:8000/api/v1/detect?confidence=0.25',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer mock-jwt-token' },
      })
    )
  })
})
