/**
 * A screen frame's still picture drawn into pixels. The frame takes its picture as an SVG
 * document that holds a copy of its page (`screen/snapshot.ts`), with every font and image written
 * in as a `data:` address. Drawn as an image onto a canvas, it loads nothing from elsewhere, so the
 * canvas is not tainted and its pixels can be read.
 *
 * The SVG is drawn at the size the pixels need, so a picture at twice the size is drawn sharp,
 * never enlarged from a smaller one.
 */

/** A frame's still picture: the SVG document and the page's size in CSS pixels. */
export interface FramePicture {
  svg: string
  width: number
  height: number
}

/** How many times a picture waits a frame for the fonts it carries to be drawn. */
const SETTLE_FRAMES = 2

const nextFrame = () =>
  new Promise<void>((resolve) => {
    // A tab in the background draws no frames, and a timeout keeps the wait short there.
    const timer = window.setTimeout(resolve, 50)
    requestAnimationFrame(() => {
      window.clearTimeout(timer)
      resolve()
    })
  })

/** The picture as an image the page has decoded. */
async function imageOf(picture: FramePicture): Promise<HTMLImageElement> {
  const image = new Image(picture.width, picture.height)
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.svg)}`
  await image.decode()
  // An engine may decode the image before the fonts written into it are ready, and draws them
  // a frame or two later.
  for (let wait = 0; wait < SETTLE_FRAMES; wait++) await nextFrame()
  return image
}

/**
 * The picture drawn onto a canvas, `scale` canvas pixels for each CSS pixel, and cut at `height`
 * CSS pixels: a frame's window is often shorter than its page. A page shorter than `height` keeps
 * its own height.
 */
export async function rasterize(
  picture: FramePicture,
  scale: number,
  height = picture.height,
): Promise<HTMLCanvasElement> {
  const image = await imageOf(picture)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(Math.min(height, picture.height) * scale))
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('This browser cannot draw a picture right now.')
  context.drawImage(image, 0, 0, picture.width * scale, picture.height * scale)
  return canvas
}

/** A canvas as a PNG file. */
export function pngOf(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) reject(new Error('This browser could not make the picture.'))
      else resolve(blob)
    }, 'image/png')
  })
}

/**
 * A canvas's pixels as rows of red, green and blue bytes, each over white where it is not
 * opaque: what a PDF's image holds.
 */
export function rgbOf(canvas: HTMLCanvasElement): Uint8Array<ArrayBuffer> {
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('This browser cannot read a picture right now.')
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const rgb = new Uint8Array((data.length / 4) * 3)
  for (let from = 0, to = 0; from < data.length; from += 4, to += 3) {
    const alpha = data[from + 3]! / 255
    const over = 255 * (1 - alpha)
    rgb[to] = Math.round(data[from]! * alpha + over)
    rgb[to + 1] = Math.round(data[from + 1]! * alpha + over)
    rgb[to + 2] = Math.round(data[from + 2]! * alpha + over)
  }
  return rgb
}
