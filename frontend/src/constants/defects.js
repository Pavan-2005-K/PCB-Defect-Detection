/**
 * Canonical PCB defect class identifiers matching the YOLOv8 Nano model labels.
 * Do not rename or reorder these keys.
 */
export const DEFECT_TYPES = [
  'mouse_bite',
  'spur',
  'missing_hole',
  'short',
  'open_circuit',
  'spurious_copper',
]

export const DEFECT_META = {
  mouse_bite: {
    id: 'mouse_bite',
    label: 'Mouse Bite',
    shortCode: 'MB',
    category: 'Edge / Substrate',
    description:
      'Irregular indentation or unintended material removal along a PCB track or board edge.',
    colorHex: '#06b6d4',
    badgeClass:
      'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
    dotClass: 'bg-cyan-400',
  },
  spur: {
    id: 'spur',
    label: 'Spur',
    shortCode: 'SP',
    category: 'Copper Protrusion',
    description:
      'Sharp, unwanted copper protrusion extending outward from a conductive PCB trace.',
    colorHex: '#8b5cf6',
    badgeClass:
      'border-violet-500/35 bg-violet-500/10 text-violet-300',
    dotClass: 'bg-violet-400',
  },
  missing_hole: {
    id: 'missing_hole',
    label: 'Missing Hole',
    shortCode: 'MH',
    category: 'Drill / Via',
    description:
      'A required drilled pad or via hole is absent or not perforated during fabrication.',
    colorHex: '#f59e0b',
    badgeClass:
      'border-amber-500/35 bg-amber-500/10 text-amber-300',
    dotClass: 'bg-amber-400',
  },
  short: {
    id: 'short',
    label: 'Short',
    shortCode: 'SH',
    category: 'Electrical Bridge',
    description:
      'Unintended conductive copper bridge connecting two separate traces or pads.',
    colorHex: '#ef4444',
    badgeClass:
      'border-red-500/35 bg-red-500/10 text-red-300',
    dotClass: 'bg-red-400',
  },
  open_circuit: {
    id: 'open_circuit',
    label: 'Open Circuit',
    shortCode: 'OC',
    category: 'Trace Break',
    description:
      'Discontinuity or gap in a copper trace that interrupts the intended electrical path.',
    colorHex: '#10b981',
    badgeClass:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
    dotClass: 'bg-emerald-400',
  },
  spurious_copper: {
    id: 'spurious_copper',
    label: 'Spurious Copper',
    shortCode: 'SC',
    category: 'Surface Residue',
    description:
      'Isolated residual copper spot left on non-conductive substrate areas after etching.',
    colorHex: '#ec4899',
    badgeClass:
      'border-pink-500/35 bg-pink-500/10 text-pink-300',
    dotClass: 'bg-pink-400',
  },
}

export function getDefectMeta(defectKey) {
  if (defectKey && DEFECT_META[defectKey]) {
    return DEFECT_META[defectKey]
  }

  const label = formatDefectName(defectKey)
  return {
    id: defectKey || 'unknown',
    label,
    shortCode: 'DF',
    category: 'Unclassified',
    description: 'Detected PCB surface anomaly.',
    colorHex: '#94a3b8',
    badgeClass: 'border-slate-600 bg-slate-800 text-slate-200',
    dotClass: 'bg-slate-400',
  }
}

export function formatDefectName(defectKey) {
  if (!defectKey || typeof defectKey !== 'string') {
    return 'Unknown'
  }

  return defectKey
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}
