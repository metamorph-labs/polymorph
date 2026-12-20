import { describe, expect, it } from 'vitest'

import {
  clampZoom,
  panBy,
  START_VIEW,
  stepZoom,
  wheelPixels,
  wheelZoom,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEPS,
  zoomAt,
  zoomPercent,
} from './view'

/** The canvas's view arithmetic, which `Canvas.tsx` calls from its events. */

describe('the canvas view', () => {
  it('lists its zoom steps in order, from the least zoom to the most', () => {
    expect([...ZOOM_STEPS].sort((a, b) => a - b)).toEqual(ZOOM_STEPS)
    expect(ZOOM_STEPS[0]).toBe(ZOOM_MIN)
    expect(ZOOM_STEPS.at(-1)).toBe(ZOOM_MAX)
    expect(ZOOM_STEPS).toContain(1)
  })

  it('holds a zoom to its bounds', () => {
    expect(clampZoom(0)).toBe(ZOOM_MIN)
    expect(clampZoom(10)).toBe(ZOOM_MAX)
    expect(clampZoom(1.3)).toBe(1.3)
  })

  it('keeps the canvas point under the origin where it is when it zooms', () => {
    const view = { x: 30, y: -20, zoom: 0.5 }
    const origin = { x: 200, y: 120 }
    const under = { x: (origin.x - view.x) / view.zoom, y: (origin.y - view.y) / view.zoom }
    for (const zoom of [0.1, 0.75, 2, 4]) {
      const next = zoomAt(view, zoom, origin)
      expect(next.zoom).toBe(zoom)
      expect(next.x + under.x * next.zoom).toBeCloseTo(origin.x, 9)
      expect(next.y + under.y * next.zoom).toBeCloseTo(origin.y, 9)
    }
  })

  it('zooms no further than its bounds around an origin', () => {
    expect(zoomAt(START_VIEW, 100, { x: 0, y: 0 }).zoom).toBe(ZOOM_MAX)
    expect(zoomAt(START_VIEW, 0, { x: 0, y: 0 }).zoom).toBe(ZOOM_MIN)
  })

  it('steps to the next zoom in the direction asked, from a step or from between two', () => {
    expect(stepZoom(1, 1)).toBe(1.1)
    expect(stepZoom(1, -1)).toBe(0.9)
    expect(stepZoom(1.2, 1)).toBe(1.25)
    expect(stepZoom(1.2, -1)).toBe(1.1)
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX)
    expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN)
    // A zoom a hair off a step, which the wheel can leave, counts as the step.
    expect(stepZoom(1.0004, 1)).toBe(1.1)
    expect(stepZoom(0.9996, -1)).toBe(0.9)
  })

  it('reads a wheel’s travel in pixels, lines or pages', () => {
    expect(wheelPixels(12, 0, 600)).toBe(12)
    expect(wheelPixels(3, 1, 600)).toBe(48)
    expect(wheelPixels(-1, 2, 600)).toBe(-600)
  })

  it('zooms in for travel up and out for travel down, by the same share each way', () => {
    const inward = wheelZoom(1, -50)
    const outward = wheelZoom(1, 50)
    expect(inward).toBeGreaterThan(1)
    expect(outward).toBeLessThan(1)
    expect(inward * outward).toBeCloseTo(1, 9)
    expect(wheelZoom(1, -10_000)).toBe(ZOOM_MAX)
    expect(wheelZoom(1, 10_000)).toBe(ZOOM_MIN)
  })

  it('moves the view by a distance and keeps its zoom', () => {
    expect(panBy({ x: 5, y: 5, zoom: 2 }, -10, 20)).toEqual({ x: -5, y: 25, zoom: 2 })
  })

  it('shows the zoom as a whole percentage', () => {
    expect(zoomPercent(1)).toBe(100)
    expect(zoomPercent(0.33)).toBe(33)
    expect(zoomPercent(1.2549)).toBe(125)
  })
})
