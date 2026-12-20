import {
  applyAll,
  readability,
  setAxis,
  tokenTable,
  setPin,
  type Operation,
  type Project,
  type ReadabilityFault,
} from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import { compact, faultKey, faultWords, followed, tryChange } from './edit'

/**
 * How the design panel tries a change before it hands it to the store: the checker's refusal,
 * a readability fault the change brings, and a fault the pairing already had, which does not
 * block a change that leaves it as it is.
 */

const PAIRING = { system: 'plain', palette: 'neutral' }

/**
 * The colour of the quiet background in light mode: secondary text pinned to it cannot be read on
 * the page.
 */
function faint(project: Project): string {
  const table = tokenTable(project, PAIRING, REGISTRY)
  if (!table.ok) throw new Error('the pairing does not resolve')
  return table.table.light.find((row) => row.name === '--pm-bg-subtle')!.value
}

function built(result: ReturnType<typeof setPin>): Operation[] {
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join(' '))
  return result.ops
}

function applied(project: Project, ops: Operation[]): Project {
  const result = applyAll(project, ops, { registry: REGISTRY })
  if (!result.ok) throw new Error(result.faults.map((fault) => fault.message).join(' '))
  return result.project
}

describe('trying a change', () => {
  it('passes a change the checker and the laws accept, and returns the project it makes', () => {
    const project = smallProject()
    const tried = tryChange(project, PAIRING, built(setAxis(project, 'plain', 'geometry', 'round')))
    expect(tried.ok).toBe(true)
    if (tried.ok) expect(tried.project.systems.plain?.axes.geometry).toBe('round')
  })

  it('refuses a value the system’s schema refuses, in the checker’s words', () => {
    const project = smallProject()
    const tried = tryChange(project, PAIRING, [
      { type: 'system.set', name: 'plain', path: ['axes', 'geometry'], value: 'blob' },
    ])
    expect(tried.ok).toBe(false)
    if (!tried.ok) expect(tried.reasons[0]).toMatch(/^Not applied: /)
  })

  it('refuses a colour that makes text hard to read, and names the mode', () => {
    const project = smallProject()
    const tried = tryChange(
      project,
      PAIRING,
      built(setPin(project, 'neutral', 'light', 'text.secondary', faint(project))),
    )
    expect(tried.ok).toBe(false)
    if (!tried.ok) {
      expect(tried.reasons.some((reason) => reason.startsWith('Hard to read in light mode:'))).toBe(
        true,
      )
    }
  })

  it('lets a change through that leaves a fault the pairing already had as it was', () => {
    const start = smallProject()
    const faulty = applied(
      start,
      built(setPin(start, 'neutral', 'light', 'text.secondary', faint(start))),
    )
    expect(readability(faulty, PAIRING, REGISTRY).lawful).toBe(false)
    const tried = tryChange(faulty, PAIRING, built(setAxis(faulty, 'plain', 'geometry', 'round')))
    expect(tried.ok).toBe(true)
  })
})

describe('trying a change to the systems themselves', () => {
  it('follows a rename, so a faulty pairing can still be renamed', () => {
    const start = smallProject()
    const faulty = applied(
      start,
      built(setPin(start, 'neutral', 'light', 'text.secondary', faint(start))),
    )
    const tried = tryChange(faulty, PAIRING, [
      { type: 'system.rename', from: 'plain', to: 'brand' },
    ])
    expect(tried.ok).toBe(true)
    expect(followed(PAIRING, [{ type: 'system.rename', from: 'plain', to: 'brand' }])).toEqual({
      system: 'brand',
      palette: 'neutral',
    })
  })

  it('reads no pairing after a group that removes the pairing’s system', () => {
    const start = smallProject()
    const copied = applied(start, [
      { type: 'system.add', system: { ...start.systems.plain!, name: 'spare' } },
    ])
    const tried = tryChange(copied, { system: 'spare', palette: 'neutral' }, [
      { type: 'system.remove', name: 'spare' },
    ])
    expect(tried.ok).toBe(true)
  })
})

describe('a fault across two versions of a pairing', () => {
  const fault = (message: string): ReadabilityFault => ({
    kind: 'contrast',
    mode: 'light',
    message,
    controls: [],
  })

  it('is the same fault while the same pair fails in the same mode, whatever ratio it reached', () => {
    expect(faultKey(fault('plain/neutral (light): text.muted on bg.app reached 3.1:1.'))).toBe(
      faultKey(fault('brand/neutral (light): text.muted on bg.app reached 2.4:1.')),
    )
    expect(faultKey(fault('plain (light): text.muted on bg.app reached 3.1:1.'))).not.toBe(
      faultKey({ ...fault('plain (light): text.muted on bg.app reached 3.1:1.'), mode: 'dark' }),
    )
  })

  it('is said in the panel’s words, with the mode a contrast fault is in', () => {
    expect(faultWords(fault('a reached b'))).toBe('Hard to read in light mode: a reached b')
    expect(faultWords({ kind: 'coherence', message: 'm', controls: [] })).toBe(
      'These settings do not go together: m',
    )
  })
})

describe('reasons beside a control', () => {
  it('shows the first reason in full and counts the rest', () => {
    expect(compact(['One.'])).toBe('One.')
    expect(compact(['One.', 'Two.', 'Three.'])).toBe('One. And 2 more like it.')
  })
})
