import { describe, expect, it } from 'vitest'
import { filterAndSortInspections } from '../historyFilters'

const SAMPLE_RECORDS = [
  {
    id: '1',
    created_at: '2026-11-28T10:00:00Z',
    model_name: 'YOLOv8 Nano',
    image_width: 640,
    image_height: 480,
    total_defects: 3,
    defect_counts: { mouse_bite: 2, spur: 1 },
  },
  {
    id: '2',
    created_at: '2026-11-30T10:00:00Z',
    model_name: 'YOLOv8 Nano',
    image_width: 800,
    image_height: 600,
    total_defects: 0,
    defect_counts: {},
  },
  {
    id: '3',
    created_at: '2026-11-29T10:00:00Z',
    model_name: 'YOLOv8 Nano',
    image_width: 1024,
    image_height: 768,
    total_defects: 5,
    defect_counts: { short: 4, open_circuit: 1 },
  },
]

describe('Inspection history filtering and sorting', () => {
  it('sorts newest first by default', () => {
    const result = filterAndSortInspections(SAMPLE_RECORDS)
    expect(result.map((r) => r.id)).toEqual(['2', '3', '1'])
  })

  it('filters by defect category and zero/non-zero counts', () => {
    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { categoryFilter: 'no_defects' }).map((r) => r.id)
    ).toEqual(['2'])

    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { categoryFilter: 'with_defects' }).map((r) => r.id)
    ).toEqual(['3', '1'])

    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { categoryFilter: 'mouse_bite' }).map((r) => r.id)
    ).toEqual(['1'])
  })

  it('filters by search query across defect labels and dimensions', () => {
    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { searchQuery: 'short' }).map((r) => r.id)
    ).toEqual(['3'])

    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { searchQuery: '800x600' }).map((r) => r.id)
    ).toEqual(['2'])
  })

  it('supports oldest, most_defects, and fewest_defects sorting', () => {
    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { sortBy: 'oldest' }).map((r) => r.id)
    ).toEqual(['1', '3', '2'])

    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { sortBy: 'most_defects' }).map((r) => r.id)
    ).toEqual(['3', '1', '2'])

    expect(
      filterAndSortInspections(SAMPLE_RECORDS, { sortBy: 'fewest_defects' }).map((r) => r.id)
    ).toEqual(['2', '1', '3'])
  })
})
