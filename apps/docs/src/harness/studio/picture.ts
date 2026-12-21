/**
 * A still picture of a frame as a bitmap. The frame's own picture is an SVG document that holds a
 * copy of its page (`screen/snapshot.ts`), and a browser lays that copy out again each time the
 * picture is painted fresh, which costs as much as a page. A canvas of many frames shows each
 * picture as a bitmap instead, made once from the SVG, which paints at any zoom for the cost of a
 * photo and holds far less memory than the document behind an SVG.
 *
 * The bitmap is drawn at half the frame's size in CSS pixels. A still picture stands for a frame
 * seen at half its size or less, where half its pixels are enough; a frame seen larger is drawn
 * live.
 */

/** The share of a frame's CSS pixels its picture is drawn at. */
export const PICTURE_SCALE = 0.5

/**
 * A bitmap of the window of a page's picture: its top `height` pixels, `width` wide, at
 * `PICTURE_SCALE`. Its pixels cannot be read back, because a page copied into SVG marks a canvas
 * it is drawn on as not readable; it is only ever shown.
 */
export async function pictureBitmap(
  svg: string,
  width: number,
  height: number,
): Promise<ImageBitmap> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const across = Math.max(1, Math.round(width * PICTURE_SCALE))
    const down = Math.max(1, Math.round(height * PICTURE_SCALE))
    const canvas = new OffscreenCanvas(across, down)
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('the browser draws no canvas')
    const shown = Math.min(height, image.naturalHeight || height)
    context.drawImage(image, 0, 0, width, shown, 0, 0, across, shown * PICTURE_SCALE)
    return canvas.transferToImageBitmap()
  } finally {
    URL.revokeObjectURL(url)
  }
}
