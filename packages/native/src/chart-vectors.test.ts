import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { CHART_VECTORS_PATH, chartVectors, chartVectorsText } from './chart-vectors'

const ROOT = resolve(import.meta.dirname, '../../..')

/**
 * The chart vectors the Compose members' port of the engine is held to
 * (`ChartMathTest` on the JVM) are what the engine gives now. A change to the
 * engine's arithmetic fails here until the file is written again, and then
 * fails on Android until the port gives the same numbers.
 */
describe('the chart vectors', () => {
  it(`${CHART_VECTORS_PATH} is what the engine gives`, () => {
    const onDisk = readFileSync(resolve(ROOT, CHART_VECTORS_PATH), 'utf8')
    expect(onDisk, 'run node packages/native/bin/chart-vectors.js').toBe(chartVectorsText())
  })

  it('are computed in UTC whatever the zone the suite runs in, and leave the zone as it was', () => {
    const zone = process.env.TZ
    process.env.TZ = 'America/Los_Angeles'
    try {
      expect(chartVectorsText()).toBe(readFileSync(resolve(ROOT, CHART_VECTORS_PATH), 'utf8'))
      expect(process.env.TZ).toBe('America/Los_Angeles')
    } finally {
      if (zone === undefined) delete process.env.TZ
      else process.env.TZ = zone
    }
  })

  it('cover each part of the arithmetic the port holds, with more than one case each', () => {
    const vectors = chartVectors()
    for (const part of [
      'ticks',
      'linear',
      'time',
      'valueDomain',
      'band',
      'thin',
      'stack',
      'bins',
      'paths',
      'arcs',
      'numbers',
      'dates',
    ]) {
      expect((vectors[part] as unknown[]).length, part).toBeGreaterThan(1)
    }
  })
})
