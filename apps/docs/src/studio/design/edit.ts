import {
  applyAll,
  readability,
  type Built,
  type Operation,
  type OperationFault,
  type Pairing,
  type Project,
  type Readability,
  type ReadabilityFault,
} from '@polymorph/project'

import { REGISTRY } from '../../registry'
import { colourWords } from './words'

/**
 * How the design panel changes a project: it builds the operations for one edit, tries them on a
 * copy, and hands them to the project store only when the copy passes.
 *
 * The store's `dispatch` applies a group of operations as one step of the history. The panel
 * checks the group first, so a change the project's checker or the theme's laws refuse never
 * reaches the store, and the panel can say why beside the control that made it.
 */

/** How a group of operations reads in the history, and what merges repeated edits into one step. */
export interface DispatchOptions {
  /** The step's name in the history, in a designer's words: "Corners: Round". */
  label: string
  /**
   * Edits with the same tag, one after another, merge into one step of the history, so a drag
   * along a slider is undone at once.
   */
  tag?: string
}

/** The store's answer: applied, or refused with the checker's faults. */
export type DispatchResult = { ok: true } | { ok: false; faults: readonly OperationFault[] }

/** The project store's way in, which the page wires to its store. */
export type Dispatch = (
  ops: readonly Operation[],
  options: DispatchOptions,
) => DispatchResult | void

/** A change the panel tried: the project it makes, or the reasons it is refused. */
export type Tried = { ok: true; project: Project } | { ok: false; reasons: string[] }

/**
 * The identity of a readability fault across two versions of a pairing. A contrast fault's
 * message ends with the ratio it reached, which moves as a colour moves, so the key keeps the
 * words before the measure: the same pair failing in the same mode is the same fault.
 */
export function faultKey(fault: ReadabilityFault): string {
  // The message opens with the pairing's name (`plain/neutral (light): …`), which a rename changes.
  const words = (fault.message.split(' reached ')[0] ?? fault.message).replace(
    /^[a-z0-9-]+\/[a-z0-9-]+ /,
    '',
  )
  return `${fault.kind}|${fault.mode ?? ''}|${words}`
}

/** The pairing after a group of operations: its names, followed through a rename. */
export function followed(pairing: Pairing, ops: readonly Operation[]): Pairing {
  let { system, palette } = pairing
  for (const op of ops) {
    if (op.type === 'system.rename' && op.from === system) system = op.to
    if (op.type === 'palette.rename' && op.from === palette) palette = op.to
  }
  return { system, palette }
}

/**
 * A contrast fault in words. Its message names the two colour roles and the measures they missed;
 * a designer needs the two colours and the mode, so the measures are left out.
 */
function contrastWords(fault: ReadabilityFault): string {
  const mode = fault.mode === undefined ? '' : `, in ${fault.mode} mode`
  const pair = /(?:^|\s)([a-zA-Z]+\.[a-zA-Z]+) on ([a-zA-Z]+\.[a-zA-Z]+)/.exec(fault.message)
  if (pair === null) return `Hard to read${mode}: ${fault.message}`
  const [, over = '', under = ''] = pair
  const seen = /^border\.|\.underline$/.test(over) ? 'see' : 'read'
  return `Hard to ${seen}${mode}: ${colourWords(over)} on ${colourWords(under)}.`
}

/** The laws a size scale is refused by, each with the words that say what to do instead. */
const SCALES: readonly [RegExp, string][] = [
  [/^radius must stay monotone/, 'Small corners can’t be rounder than medium or large ones.'],
  [
    /^control heights must stay monotone/,
    'Small controls can’t be taller than medium or large ones.',
  ],
  [/^type steps must stay monotone/, 'Small text can’t be larger than body text.'],
]

/** A checker's reason in plain words, where it has a plain form. */
function plainReason(message: string): string {
  return SCALES.find(([law]) => law.test(message))?.[1] ?? message
}

/** A readability fault in the words the panel shows. */
export function faultWords(fault: ReadabilityFault): string {
  switch (fault.kind) {
    case 'contrast':
    case 'gradient':
    case 'glass':
      return contrastWords(fault)
    case 'coherence':
      return `These settings don’t work together: ${fault.message}`
    case 'schema':
      return `That value doesn’t work: ${plainReason(fault.message)}`
    case 'exception':
      return `This override can’t be used: ${fault.message}`
    case 'resolve':
      return `These settings don’t work: ${fault.message}`
  }
}

/** A fault of the project's checker, in the words the panel shows. */
export function operationWords(fault: OperationFault): string {
  return `Not changed: ${plainReason(fault.message)}`
}

/**
 * Tries a group of operations on the project. The group is refused when the checker refuses the
 * project it makes, or when the pairing it makes has a readability fault the pairing did not have
 * before. A rename is followed, so the pairing read after the group is the one renamed. A fault the pairing already had does not block a change, so a designer can fix one
 * fault at a time.
 */
export function tryChange(
  project: Project,
  pairing: Pairing,
  ops: readonly Operation[],
  before: Readability = readability(project, pairing, REGISTRY),
): Tried {
  const applied = applyAll(project, ops, { registry: REGISTRY })
  if (!applied.ok) return { ok: false, reasons: applied.faults.map(operationWords) }
  // A group that removes the pairing's system or palette leaves no pairing to read.
  const next = followed(pairing, ops)
  if (
    applied.project.systems[next.system] === undefined ||
    applied.project.palettes[next.palette] === undefined
  ) {
    return { ok: true, project: applied.project }
  }
  const after = readability(applied.project, next, REGISTRY)
  const known = new Set(before.faults.map(faultKey))
  const added = after.faults.filter((fault) => !known.has(faultKey(fault)))
  if (added.length > 0) return { ok: false, reasons: added.map(faultWords) }
  return { ok: true, project: applied.project }
}

/** The reasons a helper of the system core refused to build its operations. */
export function builtReasons(built: Built): string[] {
  return built.ok ? [] : built.faults.map(operationWords)
}

/**
 * Reasons as the panel shows them beside a control: the first in full and how many more there
 * are, because one pinned colour can fail on every background it is drawn on.
 */
export function compact(reasons: readonly string[]): string {
  const [first = '', ...rest] = reasons
  if (rest.length === 0) return first
  return `${first} And ${String(rest.length)} more.`
}
