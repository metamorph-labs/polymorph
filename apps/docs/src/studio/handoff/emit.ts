import { assetFile, type Project, type ProjectRegistry, type Screen } from '@polymorph/project'
import { lowerScreen, type LowerOptions } from '@polymorph/spec/lower'
import type { ScreenSpec } from '@polymorph/spec/schema'
import { validateSpec } from '@polymorph/spec/validate'

import type { EmitOptions, StudioEngine } from '../engine/client'
import { targetInfo, type HandoffTarget } from './targets'

/**
 * A screen's code for a target, written by the project's emitters in Studio's engine worker.
 *
 * The worker loads each emitter's tools the first time it is asked: Prettier's standalone build
 * and its plugins on the first screen, TypeScript for an Angular, SwiftUI or Compose screen with
 * inputs, and the iOS or Android member package on the first screen for that platform. A page
 * with no build is not emitted: HTML has no way to bind a screen's actions and lists, which a
 * page sets from a script beside its markup, so the elements are answered with no code.
 *
 * Before a SwiftUI or Compose screen is emitted, the screen is checked against the native screen
 * contract (`design/native/screen-contract.md`), so a screen the phones cannot draw, such as one
 * whose root is the web's app frame, is answered with the contract's reasons and no code.
 */

export type Emission =
  | { kind: 'code'; code: string }
  /** A page with no build, which no emitter writes. */
  | { kind: 'elements' }
  /** The emitter cannot write this screen for the target; each reason is a sentence. */
  | { kind: 'refused'; reasons: string[] }

/** The project's blocks and assets as the emitters take them: each asset by its path in the project. */
export function emitOptionsOf(project: Project): Required<Pick<EmitOptions, 'blocks' | 'assets'>> {
  return {
    blocks: Object.fromEntries(
      Object.entries(project.blocks).map(([id, block]) => [id, { root: block.root }]),
    ) as unknown as NonNullable<LowerOptions['blocks']>,
    assets: Object.fromEntries(
      Object.values(project.assets).map((asset) => [asset.id, assetFile(asset)]),
    ),
  }
}

/** A project's screen as a screen spec: the spec with the project's additions, which the emitters lower. */
export const specOf = (screen: Screen): ScreenSpec => screen as unknown as ScreenSpec

/**
 * An emitter's or a check's message as a sentence: a first word that is a plain word starts with a
 * capital, and a name from code (`n_title000`, `onSave`) is left as it is written.
 */
export function sentence(message: string): string {
  const trimmed = message.trim()
  const first = trimmed.split(/\s/)[0] ?? ''
  const capital = /^[a-z]+[,:;]?$/.test(first)
    ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
    : trimmed
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

/** The reasons a native platform cannot draw a screen, or none. */
export function nativeReasons(
  project: Project,
  screen: Screen,
  platform: 'ios' | 'android',
  registry: ProjectRegistry,
): string[] {
  let lowered: ScreenSpec
  try {
    lowered = lowerScreen(specOf(screen), emitOptionsOf(project))
  } catch (error) {
    return [sentence(error instanceof Error ? error.message : String(error))]
  }
  const verdict = validateSpec(registry, { ...lowered, platform })
  // The fault nearest the root first, since it decides most: a root that is no page archetype
  // says what the screen must become. A fault repeated at several places is said once.
  const depth = (path: string) => path.match(/[./[]/g)?.length ?? 0
  const nearest = [...verdict.faults].sort((a, b) => depth(a.path) - depth(b.path))
  return [...new Set(nearest.map((fault) => sentence(fault.message)))]
}

/** The emissions already asked of each engine, by target and screen, so a screen is emitted once. */
const asked = new WeakMap<StudioEngine, Map<string, Promise<Emission>>>()

/** How many emissions an engine keeps; the oldest goes first. */
const KEPT = 96

/** A screen's code for a target, or why there is none. */
export function emitFor(
  engine: StudioEngine,
  project: Project,
  screen: Screen,
  target: HandoffTarget,
  registry: ProjectRegistry,
): Promise<Emission> {
  if (target === 'elements') return Promise.resolve({ kind: 'elements' })
  const options = emitOptionsOf(project)
  const key = `${target}\n${JSON.stringify(screen)}\n${JSON.stringify(options)}`
  const held = asked.get(engine) ?? new Map<string, Promise<Emission>>()
  asked.set(engine, held)
  const known = held.get(key)
  if (known !== undefined) return known

  const answer = (async (): Promise<Emission> => {
    if (target === 'ios' || target === 'android') {
      const reasons = nativeReasons(project, screen, target, registry)
      if (reasons.length > 0) return { kind: 'refused', reasons }
    }
    try {
      return { kind: 'code', code: await engine.emit(specOf(screen), target, options) }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return { kind: 'refused', reasons: [sentence(message)] }
    }
  })()
  held.set(key, answer)
  if (held.size > KEPT) held.delete(held.keys().next().value as string)
  return answer
}

/** The title a refusal is shown under: "This screen can’t be written in SwiftUI yet". */
export const refusalTitle = (target: HandoffTarget): string =>
  `This screen can’t be written in ${targetInfo(target).label} yet`
