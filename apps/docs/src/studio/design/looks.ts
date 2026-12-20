import type { Operation, Palette, System } from '@polymorph/project'
import type { ProposeAnswer } from '@polymorph/project/propose'

import { REGISTRY } from '../../registry'
import type { StudioEngine } from '../engine/client'
import { CORNERS, DEPTH, hueWords, SPACING, TYPE_STYLE } from './words'

/**
 * The three looks the mood words propose: which house systems they start from, the operations
 * that make the pairing being edited one of them, and each look in words.
 */

/** What the panel asks of the engine: a proposal from words. */
export type Proposer = Pick<StudioEngine, 'propose'>

export interface Look {
  answer: ProposeAnswer
  system: System
  palette: Palette
}

/** The axes two house systems differ on. */
function divergence(
  a: Readonly<Record<string, string>>,
  b: Readonly<Record<string, string>>,
): number {
  return Object.keys(a).filter((axis) => a[axis] !== b[axis]).length
}

/**
 * Two designed house systems far from `base` and from each other: the farthest from it, then the
 * one whose nearest of the two is farthest. Ties go to the earlier name, so the choice is stable.
 */
export function contrasting(base: string): string[] {
  const houses = REGISTRY.theme.systems
    .filter((system) => system.kind === 'designed')
    .map((system) => ({ name: system.name, axes: system.axes as Readonly<Record<string, string>> }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const start = houses.find((system) => system.name === base)
  if (start === undefined) return houses.slice(0, 2).map((system) => system.name)
  const chosen = [start]
  for (let round = 0; round < 2; round += 1) {
    let best: (typeof houses)[number] | undefined
    let farthest = -1
    for (const candidate of houses) {
      if (chosen.includes(candidate)) continue
      const near = Math.min(...chosen.map((picked) => divergence(picked.axes, candidate.axes)))
      if (near > farthest) {
        farthest = near
        best = candidate
      }
    }
    if (best !== undefined) chosen.push(best)
  }
  return chosen.slice(1).map((system) => system.name)
}

/** The ops that make the pairing being edited a look, keeping the pairing's names. */
export function lookOps(look: Look, system: System, palette: Palette): Operation[] {
  const { moreContrast: _partner, chartCaps: _caps, ...colours } = look.palette
  return [
    {
      type: 'system.set',
      name: system.name,
      path: [],
      value: { ...look.system, name: system.name, defaultPalette: palette.name },
    },
    {
      type: 'palette.set',
      name: palette.name,
      path: [],
      value: {
        ...colours,
        name: palette.name,
        ...(palette.moreContrast === undefined ? {} : { moreContrast: palette.moreContrast }),
      },
    },
  ]
}

/** A look in words, for the people who cannot see its sample. */
export function lookWords(look: Look): string {
  const axes = look.system.axes
  return [
    `Corners: ${CORNERS[axes.geometry].label}`,
    `Spacing: ${SPACING[axes.density].label}`,
    `Type: ${TYPE_STYLE[axes.typePersonality].label}`,
    `Depth: ${DEPTH[axes.depth].label}`,
    `Accent: ${hueWords(look.palette.accentHue)}`,
  ].join(' · ')
}
