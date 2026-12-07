/**
 * A signature as data, the ink drawn from it, and the pictures a product stores
 * (`design/components/signature-pad.md`). SignaturePad uses them in every
 * framework, so a stroke drawn in Vue is recorded, smoothed and exported as one
 * drawn in React is.
 *
 * A point's coordinates are in units of the pad's height, from its top-left
 * corner: `y` runs from 0 to 1 and `x` from 0 to the pad's aspect ratio. A value
 * is the same at every width the pad is drawn at, so a resize changes nothing in
 * it, and the ink is drawn again from it at whatever size the pad has.
 */

/** One sample of a stroke, in units of the pad's height. */
export interface SignaturePoint {
  x: number
  y: number
  /**
   * How heavy the line is here, from 0 to 1: the pen's pressure where the
   * pointer reports one, and otherwise the slower the hand, the heavier.
   */
  weight: number
}

/** One continuous line, from the press to the release. */
export interface SignatureStroke {
  points: SignaturePoint[]
}

/** The pad's sizes. Each is an aspect ratio, so the pad keeps its shape at every width. */
export type SignaturePadSize = 'sm' | 'md' | 'lg'

/** A stroke being drawn: the stroke so far, and the time of its last sample. */
export interface SignatureDraft {
  stroke: SignatureStroke
  time: number
}

/** The box the ink is drawn in, in units of the pad's height. */
export interface SignatureView {
  width: number
  height: number
}

/** One pointer sample, before it becomes a point. `pressure` is `null` when no pen reports one. */
export interface SignatureSample {
  x: number
  y: number
  time: number
  pressure: number | null
}

/**
 * Width over height for each size. `md` is the default: 128px tall in a 320px
 * column, enough for a finger. `sm` suits a dense form, and `lg` a phone or a
 * tablet handed to the person who signs.
 */
const ASPECTS: Readonly<Record<SignaturePadSize, number>> = { sm: 4, md: 2.5, lg: 2 }

/** The line's mean width, as a share of the pad's height. */
const INK = 0.02
/** The narrowest and widest line, as multiples of `INK`: the width varies a little, not a lot. */
const THIN = 0.6
const SPREAD = 0.8
/** A sample nearer the last point than this adds nothing a reader could see. */
const MIN_STEP = 0.004
/** The speed, in pad heights per millisecond, at which a line is at its lightest. */
const FAST = 0.008
/** How much of the previous weight a new point keeps, so the width does not jitter. */
const KEEP = 0.7
/** A tap's weight, and the first point's where no pen reports a pressure. */
const REST_WEIGHT = 0.5

/** The aspect ratio a size draws the pad at, width over height. */
export function signatureAspect(size: SignaturePadSize): number {
  return ASPECTS[size] ?? ASPECTS.md
}

/**
 * The box the ink is drawn in: the pad's own shape, widened only when the
 * value holds ink past its right or bottom edge. A value drawn on a wider pad
 * is then shown whole and smaller, never cut off and never stretched, with
 * one line width to spare so the line's round end is not cut either. Ink held
 * to the pad's own edge, as a stroke that leaves the pad is, does not widen it.
 */
export function signatureView(
  strokes: readonly SignatureStroke[],
  size: SignaturePadSize,
): SignatureView {
  const aspect = signatureAspect(size)
  let right = 0
  let bottom = 0
  for (const stroke of strokes) {
    for (const point of stroke.points) {
      right = Math.max(right, point.x)
      bottom = Math.max(bottom, point.y)
    }
  }
  const spare = right > aspect || bottom > 1 ? INK : 0
  const width = Math.max(aspect, right + spare, (bottom + spare) * aspect)
  return { width, height: width / aspect }
}

const round = (value: number, places: number) => {
  const factor = 10 ** places
  return Math.round(value * factor) / factor
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/**
 * The samples a pointer event carries, in the view's units. A move event holds
 * every position the pointer passed since the last frame (`getCoalescedEvents`),
 * so a fast stroke keeps its curve. A sample outside the box is held to its
 * edge, as ink stops at the edge of the paper.
 */
export function signatureSamples(
  event: PointerEvent,
  box: Element,
  view: SignatureView,
): SignatureSample[] {
  const rect = box.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return []
  const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
  const events = coalesced.length > 0 ? coalesced : [event]
  return events.map((sample) => ({
    x: clamp(((sample.clientX - rect.left) / rect.width) * view.width, 0, view.width),
    y: clamp(((sample.clientY - rect.top) / rect.height) * view.height, 0, view.height),
    time: sample.timeStamp,
    pressure: sample.pointerType === 'pen' && sample.pressure > 0 ? sample.pressure : null,
  }))
}

/**
 * Adds one sample to a stroke, or starts one from it. A sample too near the
 * last point is skipped, and the time is kept from the last point drawn, so the
 * speed is measured over the distance that was drawn.
 */
export function extendSignatureStroke(
  draft: SignatureDraft | null,
  sample: SignatureSample,
): SignatureDraft {
  const x = round(sample.x, 4)
  const y = round(sample.y, 4)
  if (draft === null) {
    const weight = round(sample.pressure ?? REST_WEIGHT, 2)
    return { stroke: { points: [{ x, y, weight }] }, time: sample.time }
  }
  const points = draft.stroke.points
  const last = points[points.length - 1]
  if (last === undefined) return extendSignatureStroke(null, sample)
  const distance = Math.hypot(x - last.x, y - last.y)
  if (distance < MIN_STEP) return draft
  const target =
    sample.pressure ?? clamp(1 - distance / Math.max(1, sample.time - draft.time) / FAST, 0, 1)
  const weight = round(last.weight * KEEP + target * (1 - KEEP), 2)
  return { stroke: { points: [...points, { x, y, weight }] }, time: sample.time }
}

/** A pointer event's samples added to the stroke being drawn, or the stroke a press starts. */
export function drawSignatureStroke(
  draft: SignatureDraft | null,
  event: PointerEvent,
  box: Element,
  view: SignatureView,
): SignatureDraft | null {
  let next = draft
  for (const sample of signatureSamples(event, box, view))
    next = extendSignatureStroke(next, sample)
  return next
}

const radiusOf = (point: SignaturePoint) => (INK / 2) * (THIN + SPREAD * clamp(point.weight, 0, 1))

/** A number for a path: four places, which is finer than a pixel at any size the pad is drawn. */
const n = (value: number) => String(round(value, 4))

/** The outlines already computed. A stroke is never changed in place, so its outline holds. */
const outlines = new WeakMap<SignatureStroke, string>()

/**
 * A stroke's ink as an SVG path: the outline of a line whose width follows each
 * point's weight, filled. Each side is a quadratic curve through the midpoints
 * of its offsets, so the line is smooth between samples, and each end is a
 * half circle. A stroke of one point, a tap, is a dot. A filled outline, and not
 * a stroked line, is what lets the width vary along it.
 */
export function signatureStrokePath(stroke: SignatureStroke): string {
  const known = outlines.get(stroke)
  if (known !== undefined) return known
  const path = outline(stroke.points)
  outlines.set(stroke, path)
  return path
}

function outline(points: readonly SignaturePoint[]): string {
  const first = points[0]
  if (first === undefined) return ''
  if (points.length === 1) {
    const r = radiusOf(first)
    return (
      `M${n(first.x - r)} ${n(first.y)}` +
      `A${n(r)} ${n(r)} 0 1 0 ${n(first.x + r)} ${n(first.y)}` +
      `A${n(r)} ${n(r)} 0 1 0 ${n(first.x - r)} ${n(first.y)}Z`
    )
  }

  const left: { x: number; y: number }[] = []
  const right: { x: number; y: number }[] = []
  const radii: number[] = []
  let tangent = { x: 1, y: 0 }
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)] ?? point
    const after = points[Math.min(points.length - 1, index + 1)] ?? point
    const dx = after.x - before.x
    const dy = after.y - before.y
    const length = Math.hypot(dx, dy)
    // A point whose neighbours coincide keeps the direction the line had.
    if (length > 0) tangent = { x: dx / length, y: dy / length }
    const r = radiusOf(point)
    radii.push(r)
    left.push({ x: point.x - tangent.y * r, y: point.y + tangent.x * r })
    right.push({ x: point.x + tangent.y * r, y: point.y - tangent.x * r })
  })

  const side = (offsets: { x: number; y: number }[]) => {
    let d = ''
    for (let index = 1; index < offsets.length - 1; index += 1) {
      const control = offsets[index] as { x: number; y: number }
      const next = offsets[index + 1] as { x: number; y: number }
      d += `Q${n(control.x)} ${n(control.y)} ${n((control.x + next.x) / 2)} ${n((control.y + next.y) / 2)}`
    }
    const end = offsets[offsets.length - 1] as { x: number; y: number }
    return `${d}L${n(end.x)} ${n(end.y)}`
  }

  const start = left[0] as { x: number; y: number }
  const back = [...right].reverse()
  const endRadius = radii[radii.length - 1] as number
  const startRadius = radii[0] as number
  const turn = back[0] as { x: number; y: number }
  // Each cap is a half circle around the end it closes, drawn from one side's offset to the other.
  return (
    `M${n(start.x)} ${n(start.y)}${side(left)}` +
    `A${n(endRadius)} ${n(endRadius)} 0 0 0 ${n(turn.x)} ${n(turn.y)}` +
    side(back) +
    `A${n(startRadius)} ${n(startRadius)} 0 0 0 ${n(start.x)} ${n(start.y)}Z`
  )
}

/** The box around the ink, with a margin of one line width on every side; `null` with no ink. */
function inkBounds(strokes: readonly SignatureStroke[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of strokes) {
    for (const point of stroke.points) {
      const r = radiusOf(point)
      minX = Math.min(minX, point.x - r)
      minY = Math.min(minY, point.y - r)
      maxX = Math.max(maxX, point.x + r)
      maxY = Math.max(maxY, point.y + r)
    }
  }
  if (minX === Infinity) return null
  return {
    x: minX - INK,
    y: minY - INK,
    width: maxX - minX + 2 * INK,
    height: maxY - minY + 2 * INK,
  }
}

/** How a picture of a signature is sized. */
export interface SignaturePictureOptions {
  /** The picture's longest edge, in pixels. Default 512. */
  size?: number
}

/** The ink of a picture: dark on a transparent ground, whatever the theme on screen. */
const PICTURE_INK = '#000'

function pictureFrame(strokes: readonly SignatureStroke[], options: SignaturePictureOptions) {
  const bounds = inkBounds(strokes)
  if (bounds === null) return null
  const longest = Math.max(1, Math.round(options.size ?? 512))
  const scale = longest / Math.max(bounds.width, bounds.height)
  return {
    bounds,
    scale,
    width: Math.max(1, Math.round(bounds.width * scale)),
    height: Math.max(1, Math.round(bounds.height * scale)),
  }
}

/**
 * The signature as an SVG document, cropped to the ink with a margin, for a
 * document or a PDF to place. The ink is black on a transparent ground, because
 * the picture is placed on paper and not on the theme. `null` with no strokes.
 */
export function signatureSvg(
  strokes: readonly SignatureStroke[],
  options: SignaturePictureOptions = {},
): string | null {
  const frame = pictureFrame(strokes, options)
  if (frame === null) return null
  const { bounds } = frame
  const d = strokes.map(signatureStrokePath).join('')
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(bounds.x)} ${n(bounds.y)} ${n(bounds.width)} ${n(bounds.height)}" ` +
    `width="${frame.width}" height="${frame.height}"><path fill="${PICTURE_INK}" d="${d}"/></svg>`
  )
}

/**
 * The signature as a PNG, cropped to the ink with a margin, black on a
 * transparent ground. It draws the same outlines the pad draws, so the picture
 * is the signature the person saw. `null` with no strokes, or where the
 * browser makes no picture. It draws on an `OffscreenCanvas`, which needs no
 * page, so it runs in a worker too.
 */
export async function signaturePng(
  strokes: readonly SignatureStroke[],
  options: SignaturePictureOptions = {},
): Promise<Blob | null> {
  const frame = pictureFrame(strokes, options)
  if (frame === null) return null
  const canvas = new OffscreenCanvas(frame.width, frame.height)
  const context = canvas.getContext('2d')
  if (context === null) return null
  context.setTransform(
    frame.scale,
    0,
    0,
    frame.scale,
    -frame.bounds.x * frame.scale,
    -frame.bounds.y * frame.scale,
  )
  context.fillStyle = PICTURE_INK
  for (const stroke of strokes) context.fill(new Path2D(signatureStrokePath(stroke)))
  return canvas.convertToBlob({ type: 'image/png' })
}
