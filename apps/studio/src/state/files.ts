import { paletteOf } from '../logic/palette'

/**
 * Reading a picture a person chose: its bytes, then its size and its palette from its pixels.
 * All of it happens in the browser.
 */

export interface Measured {
  width: number
  height: number
  palette: string[]
}

/** The longest edge of the copy the palette is measured from. */
const SAMPLE = 48

/** A picture's size and palette. Rejects when the browser cannot decode the file as a picture. */
export async function measurePicture(blob: Blob): Promise<Measured> {
  const url = URL.createObjectURL(blob)
  try {
    const image = new window.Image()
    image.src = url
    await image.decode()
    const width = image.naturalWidth
    const height = image.naturalHeight
    if (width === 0 || height === 0) throw new Error('files: the picture has no size')
    const scale = SAMPLE / Math.max(width, height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (context === null) return { width, height, palette: [] }
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    return { width, height, palette: paletteOf(pixels) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * A file's bytes, read with the browser's reader so that a large file reports how far it has
 * come. `onProgress` is called with a share from 0 to 1.
 */
export function readFile(file: File, onProgress: (share: number) => void): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total)
    }
    reader.onerror = () => reject(reader.error ?? new Error('files: the file could not be read'))
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Blob([reader.result], { type: file.type }))
      } else reject(new Error('files: the file could not be read'))
    }
    reader.readAsArrayBuffer(file)
  })
}

/** A wait, for the steps of a read a person should be able to see. */
export const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
