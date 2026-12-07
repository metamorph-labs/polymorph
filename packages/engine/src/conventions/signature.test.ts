import { describe, expect, it } from 'vitest'

import {
  extendSignatureStroke,
  signatureAspect,
  signatureStrokePath,
  signatureSvg,
  signatureView,
  type SignatureDraft,
  type SignatureSample,
  type SignatureStroke,
} from './signature'

/**
 * The signature's data and its ink, which every framework's SignaturePad
 * shares. The members' tests draw with pointer events; these pin the rules the
 * drawing follows: what a sample becomes, how the box widens for a value drawn
 * on a wider pad, and what a picture holds.
 */

const sample = (x: number, y: number, time: number, pressure: number | null = null) =>
  ({ x, y, time, pressure }) satisfies SignatureSample

const drawn = (...samples: SignatureSample[]): SignatureDraft => {
  let draft: SignatureDraft | null = null
  for (const each of samples) draft = extendSignatureStroke(draft, each)
  if (draft === null) throw new Error('No samples.')
  return draft
}

describe('extendSignatureStroke', () => {
  it('starts a stroke at rest weight, and takes a pen’s pressure as the weight', () => {
    expect(drawn(sample(0.5, 0.5, 0)).stroke.points).toEqual([{ x: 0.5, y: 0.5, weight: 0.5 }])
    expect(drawn(sample(0.5, 0.5, 0, 0.9)).stroke.points[0]?.weight).toBe(0.9)
  })

  it('skips a sample too near the last point, and measures speed from the last point drawn', () => {
    const draft = drawn(sample(0.5, 0.5, 0), sample(0.501, 0.5, 8))
    expect(draft.stroke.points).toHaveLength(1)
    expect(draft.time).toBe(0)
  })

  it('draws a slow line heavier than a fast one', () => {
    const slow = drawn(sample(0, 0.5, 0), sample(0.05, 0.5, 100), sample(0.1, 0.5, 200))
    const fast = drawn(sample(0, 0.5, 0), sample(0.05, 0.5, 4), sample(0.1, 0.5, 8))
    const last = (draft: SignatureDraft) => draft.stroke.points.at(-1)?.weight ?? 0
    expect(last(slow)).toBeGreaterThan(last(fast))
  })

  it('rounds what it stores, so a value stays small', () => {
    const point = drawn(sample(0.123456789, 0.987654321, 0)).stroke.points[0]
    expect(point).toEqual({ x: 0.1235, y: 0.9877, weight: 0.5 })
  })
})

describe('signatureView', () => {
  it('is the pad’s own shape for ink inside it', () => {
    expect(signatureAspect('md')).toBe(2.5)
    expect(signatureView([], 'md')).toEqual({ width: 2.5, height: 1 })
  })

  it('widens, keeping the shape and a line width to spare, for ink past the right or the bottom edge', () => {
    const wide: SignatureStroke = { points: [{ x: 3.6, y: 0.5, weight: 0.5 }] }
    const across = signatureView([wide], 'lg')
    expect(across.width).toBeCloseTo(3.62)
    expect(across.height).toBeCloseTo(1.81)
    const low: SignatureStroke = { points: [{ x: 1, y: 1.5, weight: 0.5 }] }
    const down = signatureView([low], 'sm')
    expect(down.width).toBeCloseTo(6.08)
    expect(down.height).toBeCloseTo(1.52)
  })

  it('keeps the pad’s shape for ink held to its edge', () => {
    const edge: SignatureStroke = { points: [{ x: 2.5, y: 1, weight: 0.5 }] }
    expect(signatureView([edge], 'md')).toEqual({ width: 2.5, height: 1 })
  })
})

describe('signatureStrokePath', () => {
  it('draws a tap as a dot', () => {
    const path = signatureStrokePath({ points: [{ x: 1, y: 0.5, weight: 0.5 }] })
    expect(path).toMatch(/^M[\d.]+ 0\.5A.*A.*Z$/)
  })

  it('draws a line as one closed outline with curved sides and round ends', () => {
    const path = signatureStrokePath(
      drawn(sample(0, 0.5, 0), sample(0.1, 0.4, 50), sample(0.2, 0.5, 100), sample(0.3, 0.4, 150))
        .stroke,
    )
    expect(path.startsWith('M')).toBe(true)
    expect(path.endsWith('Z')).toBe(true)
    expect(path.match(/Q/g)).toHaveLength(4)
    expect(path.match(/A/g)).toHaveLength(2)
  })

  it('is the same string for the same stroke', () => {
    const stroke: SignatureStroke = {
      points: [
        { x: 0, y: 0, weight: 0.5 },
        { x: 1, y: 1, weight: 0.5 },
      ],
    }
    expect(signatureStrokePath(stroke)).toBe(signatureStrokePath(stroke))
  })
})

describe('signatureSvg', () => {
  it('is nothing for no strokes', () => {
    expect(signatureSvg([])).toBeNull()
  })

  it('crops to the ink, draws it black on a transparent ground, at the size asked for', () => {
    const svg = signatureSvg(
      [
        {
          points: [
            { x: 1, y: 0.4, weight: 0.5 },
            { x: 2, y: 0.6, weight: 0.5 },
          ],
        },
      ],
      { size: 300 },
    )
    expect(svg).toContain('width="300"')
    expect(svg).toContain('fill="#000"')
    expect(svg).not.toContain('<rect')
    const box =
      /viewBox="([^"]+)"/
        .exec(svg ?? '')?.[1]
        ?.split(' ')
        .map(Number) ?? []
    // The ink runs from 1 to 2, so the box starts a little before 1 and is a little over 1 wide.
    expect(box[0]).toBeGreaterThan(0.9)
    expect(box[0]).toBeLessThan(1)
    expect(box[2]).toBeGreaterThan(1)
    expect(box[2]).toBeLessThan(1.2)
  })
})
