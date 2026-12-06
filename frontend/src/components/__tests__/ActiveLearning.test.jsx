import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import ActiveLearning from '../ActiveLearning'

vi.mock('../../contexts/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'engineer@example.com' },
    session: { access_token: 'test-token' },
  }),
}))

describe('ActiveLearning component', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders header and annotation pipeline status after fetching status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          annotation_count: 12,
          retrain_ready: false,
          annotations_needed: 38,
        }),
      })
    )

    render(<ActiveLearning />)

    expect(screen.getAllByText('Active Learning Pipeline').length).toBeGreaterThanOrEqual(1)
    await waitFor(() => {
      expect(screen.getByText(/12\/50 annotations accumulated/i)).toBeInTheDocument()
    })
  })
})
