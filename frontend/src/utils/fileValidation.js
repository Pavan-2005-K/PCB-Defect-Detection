export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024

/**
 * Validates a selected PCB image file against the backend-supported
 * MIME types (JPG, PNG, WebP) and 10 MB size ceiling.
 */
export function validatePcbImageFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image file.' }
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Please select a JPG, PNG, or WebP image.',
    }
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected image file is empty.',
    }
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Image size must be less than 10 MB.',
    }
  }

  return { valid: true, error: '' }
}

export function formatFileSize(bytes) {
  const numericBytes = Number(bytes)
  if (!Number.isFinite(numericBytes) || numericBytes < 0) {
    return '0 B'
  }

  if (numericBytes < 1024) {
    return `${numericBytes} B`
  }

  if (numericBytes < 1024 * 1024) {
    return `${(numericBytes / 1024).toFixed(1)} KB`
  }

  return `${(numericBytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatImageTypeLabel(mimeType) {
  switch (mimeType) {
    case 'image/jpeg':
      return 'JPEG'
    case 'image/png':
      return 'PNG'
    case 'image/webp':
      return 'WebP'
    default:
      return 'Image'
  }
}

export function formatCoordinates(coordinates) {
  if (!coordinates || typeof coordinates !== 'object') {
    return 'Unavailable'
  }

  const x1 = Number(coordinates.x1 ?? 0).toFixed(1)
  const y1 = Number(coordinates.y1 ?? 0).toFixed(1)
  const x2 = Number(coordinates.x2 ?? 0).toFixed(1)
  const y2 = Number(coordinates.y2 ?? 0).toFixed(1)

  return `X1: ${x1}, Y1: ${y1} → X2: ${x2}, Y2: ${y2}`
}
