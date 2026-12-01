import { describe, expect, it } from 'vitest'
import { DEFECT_META, DEFECT_TYPES, formatDefectName, getDefectMeta } from '../defects'

describe('PCB defect class definitions', () => {
  it('preserves the exact 6 canonical YOLOv8 class identifiers', () => {
    expect(DEFECT_TYPES).toEqual([
      'mouse_bite',
      'spur',
      'missing_hole',
      'short',
      'open_circuit',
      'spurious_copper',
    ])
  })

  it('provides technical descriptions and non-empty metadata for every class', () => {
    for (const type of DEFECT_TYPES) {
      const meta = DEFECT_META[type]
      expect(meta).toBeDefined()
      expect(meta.label.length).toBeGreaterThan(0)
      expect(meta.description.length).toBeGreaterThan(20)
      expect(meta.shortCode.length).toBe(2)
      expect(meta.colorHex).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('gracefully handles unknown defect identifiers', () => {
    expect(formatDefectName('custom_defect')).toBe('Custom Defect')
    expect(getDefectMeta('custom_defect').label).toBe('Custom Defect')
  })
})
