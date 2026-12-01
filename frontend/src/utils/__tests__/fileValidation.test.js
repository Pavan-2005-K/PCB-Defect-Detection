import { describe, expect, it } from 'vitest'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  formatCoordinates,
  formatFileSize,
  formatImageTypeLabel,
  validatePcbImageFile,
} from '../fileValidation'

describe('PCB image upload validation', () => {
  it('preserves supported image MIME types and 10 MB ceiling', () => {
    expect(ALLOWED_IMAGE_TYPES).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
    ])
    expect(MAX_IMAGE_SIZE_BYTES).toBe(10 * 1024 * 1024)
  })

  it('accepts valid JPG, PNG, and WebP files within 10 MB', () => {
    for (const type of ALLOWED_IMAGE_TYPES) {
      const file = new File(['pcb-data'], 'board.img', { type })
      expect(validatePcbImageFile(file)).toEqual({ valid: true, error: '' })
    }
  })

  it('accepts a file at the exact 10 MB boundary', () => {
    const file = {
      name: 'exact_limit.png',
      type: 'image/png',
      size: MAX_IMAGE_SIZE_BYTES,
    }
    expect(validatePcbImageFile(file)).toEqual({ valid: true, error: '' })
  })

  it('rejects unsupported file formats', () => {
    const gifFile = new File(['gif'], 'board.gif', { type: 'image/gif' })
    const pdfFile = new File(['pdf'], 'report.pdf', { type: 'application/pdf' })

    expect(validatePcbImageFile(gifFile)).toEqual({
      valid: false,
      error: 'Please select a JPG, PNG, or WebP image.',
    })
    expect(validatePcbImageFile(pdfFile)).toEqual({
      valid: false,
      error: 'Please select a JPG, PNG, or WebP image.',
    })
  })

  it('rejects empty files and files exceeding 10 MB', () => {
    const emptyFile = new File([], 'empty.png', { type: 'image/png' })
    const oversizedFile = {
      name: 'huge.jpg',
      type: 'image/jpeg',
      size: MAX_IMAGE_SIZE_BYTES + 1,
    }

    expect(validatePcbImageFile(emptyFile)).toEqual({
      valid: false,
      error: 'The selected image file is empty.',
    })
    expect(validatePcbImageFile(oversizedFile)).toEqual({
      valid: false,
      error: 'Image size must be less than 10 MB.',
    })
  })

  it('formats file sizes, MIME labels, and bounding box coordinates cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.00 MB')
    expect(formatImageTypeLabel('image/jpeg')).toBe('JPEG')
    expect(formatImageTypeLabel('image/png')).toBe('PNG')
    expect(formatImageTypeLabel('image/webp')).toBe('WebP')
    expect(
      formatCoordinates({ x1: 10.2, y1: 20.5, x2: 50, y2: 60.25 })
    ).toBe('X1: 10.2, Y1: 20.5 → X2: 50.0, Y2: 60.3')
  })
})
