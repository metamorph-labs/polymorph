import type { FrameVision } from './protocol'

/**
 * Colour blindness, simulated as one colour matrix for each kind, which the frame applies to its
 * whole page as an SVG `feColorMatrix` filter (`views.ts`).
 *
 * Protanopia, deuteranopia and tritanopia are the matrices of Machado, Oliveira and Fernandes, "A
 * Physiologically-based Model for Simulation of Color Vision Deficiency", at full strength (a
 * severity of 1). Browsers' developer tools use the same matrices. They are defined on linear
 * RGB, the colour space an SVG filter works in unless told otherwise, so the filter says so too.
 * Achromatopsia is each colour's relative luminance, by the weights of sRGB's primaries.
 *
 * Each row of a matrix sums to one, so white stays white and black stays black, and a grey stays
 * the same grey.
 */

/** Each kind's matrix, row by row: red, green and blue out, from red, green and blue in. */
export const VISION_MATRICES: Readonly<Record<FrameVision, readonly number[]>> = {
  protanopia: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
  achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
}

/** The id of the filter that shows a kind. */
export const visionFilterId = (vision: FrameVision): string => `pm-view-${vision}`

/** A 3×3 matrix as `feColorMatrix` writes its 4×5 values: alpha and offsets left as they are. */
function matrixValues(matrix: readonly number[]): string {
  const [r1, r2, r3, g1, g2, g3, b1, b2, b3] = matrix
  return [
    [r1, r2, r3, 0, 0],
    [g1, g2, g3, 0, 0],
    [b1, b2, b3, 0, 0],
    [0, 0, 0, 1, 0],
  ]
    .map((row) => row.map((value) => String(value)).join(' '))
    .join(' ')
}

/** The SVG that holds a filter for each kind, as markup, for an element the frame adds once. */
export function visionFilters(): string {
  const filters = (Object.keys(VISION_MATRICES) as FrameVision[])
    .map(
      (vision) =>
        `<filter id="${visionFilterId(vision)}" color-interpolation-filters="linearRGB">` +
        `<feColorMatrix type="matrix" values="${matrixValues(VISION_MATRICES[vision])}"/>` +
        '</filter>',
    )
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;inline-size:0;block-size:0;overflow:hidden"><defs>${filters}</defs></svg>`
}
