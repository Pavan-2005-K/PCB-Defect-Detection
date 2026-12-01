import { formatDefectName } from '../constants/defects'

/**
 * Filters and sorts already-fetched inspection records on the client side
 * without altering database queries or access controls.
 */
export function filterAndSortInspections(
  inspections,
  { searchQuery = '', categoryFilter = 'all', sortBy = 'newest' } = {}
) {
  if (!Array.isArray(inspections)) return []

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filtered = inspections.filter((inspection) => {
    const counts = inspection.defect_counts || {}
    const totalDefects = Number(inspection.total_defects || 0)

    if (categoryFilter === 'with_defects' && totalDefects <= 0) {
      return false
    }

    if (categoryFilter === 'no_defects' && totalDefects !== 0) {
      return false
    }

    if (
      categoryFilter !== 'all' &&
      categoryFilter !== 'with_defects' &&
      categoryFilter !== 'no_defects'
    ) {
      if (Number(counts[categoryFilter] || 0) <= 0) {
        return false
      }
    }

    if (!normalizedQuery) return true

    const defectLabels = Object.entries(counts)
      .filter(([, count]) => Number(count) > 0)
      .map(([key]) => `${key} ${formatDefectName(key)}`.toLowerCase())
      .join(' ')

    const formattedDate = inspection.created_at
      ? new Date(inspection.created_at).toLocaleString().toLowerCase()
      : ''

    const searchableText = [
      inspection.model_name || 'YOLOv8 Nano',
      `${inspection.image_width || ''}x${inspection.image_height || ''}`,
      `${inspection.image_width || ''} × ${inspection.image_height || ''}`,
      `${totalDefects} defects`,
      formattedDate,
      defectLabels,
    ]
      .join(' ')
      .toLowerCase()

    return searchableText.includes(normalizedQuery)
  })

  const sorted = [...filtered]
  sorted.sort((a, b) => {
    const timeA = new Date(a.created_at || 0).getTime()
    const timeB = new Date(b.created_at || 0).getTime()
    const defectsA = Number(a.total_defects || 0)
    const defectsB = Number(b.total_defects || 0)

    switch (sortBy) {
      case 'oldest':
        return timeA - timeB
      case 'most_defects':
        return defectsB - defectsA || timeB - timeA
      case 'fewest_defects':
        return defectsA - defectsB || timeB - timeA
      case 'newest':
      default:
        return timeB - timeA
    }
  })

  return sorted
}
