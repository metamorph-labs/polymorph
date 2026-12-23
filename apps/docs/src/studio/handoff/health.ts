import {
  blockFile,
  blockReach,
  checkProject,
  oneOffs,
  pairingOf,
  placementsOf,
  readability,
  screenFile,
  type OneOffPlace,
  type Pairing,
  type Project,
  type SystemRegistry,
  type Screen,
} from '@polymorph/project'
import { isActionType, takesNodeType } from '@polymorph/spec/validate'

import { listWords } from '../blocks/words'
import { faultWords } from '../design/edit'
import { selectOnCanvas } from '../flows/canvas-selection'
import { oneOffWords, placeWords } from '../oneoff/words'
import { memberWords } from '../screen/names'
import { screenTitle } from '../screen/names'
import type { StudioView } from '../state/view-store'
import { sentence } from './emit'

/**
 * The health report: what a developer would trip over in a project, and what a designer can fix
 * before the handoff. Each line names one thing and says where it is, and showing a line selects
 * that thing: an element on its screen, a screen in a state, the system the design panel edits,
 * or a comment in the Comments panel.
 *
 * The sections, in the order the report lists them:
 *
 * - Problems: the project checker's faults, and comments whose element is gone.
 * - Readability: the contrast laws' faults, for every system and palette a screen or frame wears.
 * - One-offs: a part of a screen made denser, looser or quieter than the system (a scope), with
 *   the reason the designer gave.
 * - Outside the system: a member given its own look (a patch) or drawn by hand (a Bespoke zone),
 *   the rungs a developer has to keep by hand, with the reason.
 * - States with no data: a screen with data and no state, or a state that leaves data out, which
 *   the preview makes up and the code leaves out.
 * - Flows: screens no arrow leads to or from, once a project has two screens.
 */

/** What showing a line selects. */
export type HealthTarget =
  | { kind: 'screen'; screen: string; state?: string; selection?: string[] }
  | { kind: 'system'; pairing: Pairing }
  | { kind: 'thread'; thread: string }
  | { kind: 'none' }

export interface HealthLine {
  /** Stable while the project does not change: the line's key. */
  key: string
  /** What it is, in a designer's words. */
  title: string
  /** Why it matters, the reason given, or where it is. */
  detail?: string
  target: HealthTarget
}

export type HealthSectionId = 'problems' | 'readability' | 'oneoffs' | 'ladder' | 'states' | 'flows'

export interface HealthSection {
  id: HealthSectionId
  title: string
  /** What the section checks, for a reader who meets it for the first time. */
  about: string
  /** What it says when it has no line. */
  empty: string
  lines: HealthLine[]
}

const screenName = (project: Project, id: string) => {
  const screen = project.screens[id]
  return screen === undefined ? id : `“${screenTitle(screen.name)}”`
}

/** The place a one-off is shown at: its element on its screen, or in a block where a screen draws it. */
export function oneOffTarget(project: Project, place: OneOffPlace): HealthTarget {
  if (place.screen !== undefined) {
    return { kind: 'screen', screen: place.screen, selection: [place.element] }
  }
  if (place.block === undefined) return { kind: 'none' }
  const placed = placementsOf(project, place.block).find((each) => each.screen !== undefined)
  if (placed?.screen !== undefined) {
    return {
      kind: 'screen',
      screen: placed.screen,
      selection: [`${placed.placement}/${place.element}`],
    }
  }
  // A block placed only inside other blocks is shown on the first screen that draws it.
  const screen = blockReach(project, place.block).screens[0]?.screen
  return screen === undefined ? { kind: 'none' } : { kind: 'screen', screen }
}

/** Every pairing the project's screens and frames wear, its main pairing first. */
export function pairingsInUse(project: Project): Pairing[] {
  const found = new Map<string, Pairing>()
  const add = (pairing: Pairing) => found.set(`${pairing.system}\n${pairing.palette}`, pairing)
  add(project.manifest.main)
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) add(pairingOf(project, screen))
  }
  for (const frame of project.canvas.frames) if (frame.theme !== undefined) add(frame.theme)
  return [...found.values()]
}

/** The checker's faults and the comments that lost their place. */
function problems(project: Project, registry: SystemRegistry): HealthLine[] {
  const checked = checkProject(project, registry)
  if (!('faults' in checked)) {
    return checked.lost.map((lost) => ({
      key: `lost ${lost.thread}`,
      title: `A comment on ${screenName(project, lost.screen)} lost its place`,
      detail:
        lost.element === undefined
          ? 'The state it was on is gone. Pin it again in Comments.'
          : 'The element it was on is gone. Pin it again in Comments.',
      target: { kind: 'thread', thread: lost.thread },
    }))
  }
  const screens = new Map(
    Object.values(project.screens).map((screen) => [screenFile(screen), screen.id]),
  )
  const blocks = new Map(Object.values(project.blocks).map((block) => [blockFile(block), block.id]))
  return checked.faults.map((fault, index) => {
    const screen = screens.get(fault.file)
    const block = blocks.get(fault.file)
    const system = /^systems\/(.+)\.json$/.exec(fault.file)?.[1]
    let target: HealthTarget = { kind: 'none' }
    let where = fault.file === '' ? 'The project' : `\`${fault.file}\``
    if (screen !== undefined) {
      target = {
        kind: 'screen',
        screen,
        ...(fault.id === undefined ? {} : { selection: [fault.id] }),
      }
      where = screenName(project, screen)
    } else if (block !== undefined) {
      const at = oneOffTarget(project, {
        block,
        element: fault.id ?? '',
        component: '',
        member: '',
        rung: 2,
        because: '',
        wish: '',
      })
      target = fault.id === undefined && at.kind === 'screen' ? { ...at, selection: [] } : at
      where = `The block “${project.blocks[block]?.name ?? block}”`
    } else if (system !== undefined && Object.hasOwn(project.systems, system)) {
      const pairing =
        pairingsInUse(project).find((each) => each.system === system) ?? project.manifest.main
      target = { kind: 'system', pairing }
      where = `The system “${system}”`
    }
    return {
      key: `fault ${String(index)} ${fault.file} ${fault.path}`,
      title: `${where}: ${sentence(fault.message.replaceAll('`', ''))}`,
      target,
    }
  })
}

/** The contrast laws' faults, for each pairing in use. */
function readable(project: Project, registry: SystemRegistry): HealthLine[] {
  return pairingsInUse(project).flatMap((pairing) =>
    readability(project, pairing, registry).faults.map((fault, index) => ({
      key: `readability ${pairing.system} ${pairing.palette} ${String(index)}`,
      title: faultWords(fault),
      detail: `In the system “${pairing.system}” with the palette “${pairing.palette}”.`,
      target: { kind: 'system' as const, pairing },
    })),
  )
}

/** The one-offs at a set of rungs, with their reasons. */
function oneOffLines(project: Project, places: readonly OneOffPlace[]): HealthLine[] {
  return places.map((place) => {
    const where = placeWords(project, place)
    return {
      key: `oneoff ${place.screen ?? place.block ?? ''} ${place.element}`,
      title: `${memberWords(place.member)}: ${oneOffWords(place)}`,
      detail: [where === '' ? '' : `${where}.`, `Because: ${place.because}`]
        .filter((part) => part !== '')
        .join(' '),
      target: oneOffTarget(project, place),
    }
  })
}

/** Whether an input holds data a state gives, not an action or a view the app passes. */
const holdsData = (type: string): boolean => !isActionType(type) && !takesNodeType(type)

/** Screens with data and no state, and states that leave some of the data out. */
function stateLines(project: Project): HealthLine[] {
  const lines: HealthLine[] = []
  for (const id of project.manifest.screens) {
    const screen: Screen | undefined = project.screens[id]
    if (screen === undefined) continue
    const data = screen.inputs.filter((input) => holdsData(input.type)).map((input) => input.name)
    if (data.length === 0) continue
    const states = screen.states ?? []
    if (states.length === 0) {
      lines.push({
        key: `states ${id}`,
        title: `${screenName(project, id)} has no states`,
        detail:
          'Its code has no example data, and the preview makes some up. Add a state with the data a person sees.',
        target: { kind: 'screen', screen: id },
      })
      continue
    }
    for (const state of states) {
      const missing = data.filter((name) => !Object.hasOwn(state.data, name))
      if (missing.length === 0) continue
      lines.push({
        key: `state ${id} ${state.id}`,
        title: `${screenName(project, id)}, “${state.name}”: no data for ${listWords(missing)}`,
        detail: 'The preview makes it up, and the code leaves it out of this state.',
        target: { kind: 'screen', screen: id, state: state.id },
      })
    }
  }
  return lines
}

/** Screens no arrow leads to or from, once the project has two screens. */
function flowLines(project: Project): HealthLine[] {
  const ids = project.manifest.screens.filter((id) => project.screens[id] !== undefined)
  if (ids.length < 2) return []
  const arrows = project.canvas.arrows
  if (arrows.length === 0) {
    return [
      {
        key: 'flows none',
        title: 'No arrows yet',
        detail:
          'Draw an arrow from a button to the screen it opens, so the prototype plays and a developer sees where each screen leads.',
        target: { kind: 'none' },
      },
    ]
  }
  const into = new Set(arrows.map((arrow) => arrow.to.screen))
  const from = new Set(arrows.map((arrow) => arrow.from.screen))
  const first = ids[0]
  return ids.flatMap((id): HealthLine[] => {
    const name = screenName(project, id)
    const target: HealthTarget = { kind: 'screen', screen: id }
    if (!into.has(id) && !from.has(id)) {
      return [
        {
          key: `flow ${id}`,
          title: `${name} is not linked`,
          detail: 'No arrow leads to it or from it.',
          target,
        },
      ]
    }
    const lines: HealthLine[] = []
    if (!into.has(id) && id !== first) {
      lines.push({
        key: `flow in ${id}`,
        title: `No arrow leads to ${name}`,
        detail: 'A person has no way to reach it in the prototype.',
        target,
      })
    }
    if (!from.has(id)) {
      lines.push({
        key: `flow out ${id}`,
        title: `No arrow leads on from ${name}`,
        detail: 'The prototype ends here. A last screen may mean to.',
        target,
      })
    }
    return lines
  })
}

/** The report's sections, each with its lines. */
export function healthReport(project: Project, registry: SystemRegistry): HealthSection[] {
  const places = oneOffs(project)
  return [
    {
      id: 'problems',
      title: 'Problems',
      about: 'What the project’s checker refuses, and comments that lost their place.',
      empty: 'Nothing to fix: every screen, block and system checks.',
      lines: problems(project, registry),
    },
    {
      id: 'readability',
      title: 'Readability',
      about: 'Text and controls whose colours are too close to read, in each system in use.',
      empty: 'Every system in use is readable.',
      lines: readable(project, registry),
    },
    {
      id: 'oneoffs',
      title: 'One-offs',
      about: 'Parts of a screen made denser, looser or quieter than the system, with your reason.',
      empty: 'No one-offs: every screen follows the system’s density and tone.',
      lines: oneOffLines(
        project,
        places.filter((place) => place.rung === 2),
      ),
    },
    {
      id: 'ladder',
      title: 'Outside the system',
      about:
        'Components given their own look or drawn by hand. A developer keeps each by hand, so each has a reason.',
      empty: 'Nothing is drawn outside the system.',
      lines: oneOffLines(
        project,
        places.filter((place) => place.rung !== 2),
      ),
    },
    {
      id: 'states',
      title: 'States with no data',
      about: 'Data a screen shows that no state gives, which the preview makes up.',
      empty: 'Every state gives the data its screen shows.',
      lines: stateLines(project),
    },
    {
      id: 'flows',
      title: 'Flows',
      about: 'Screens no arrow leads to or from.',
      empty: 'Every screen is linked.',
      lines: flowLines(project),
    },
  ]
}

/** How many lines the report has. */
export const healthCount = (sections: readonly HealthSection[]): number =>
  sections.reduce((total, section) => total + section.lines.length, 0)

/**
 * The change to the view that shows a line's target: the screen, in the state, with the element
 * selected and its frames selected on the canvas; or the system open in the design panel. A
 * thread is shown by the Comments panel, not the view.
 */
export function viewFor(
  project: Project,
  view: StudioView,
  target: HealthTarget,
): Partial<StudioView> | null {
  if (target.kind === 'screen') {
    const first = project.screens[target.screen]?.states?.[0]?.id
    const frames = project.canvas.frames
      .filter(
        (frame) =>
          frame.screen === target.screen &&
          (target.state === undefined || (frame.state ?? first) === target.state),
      )
      .map((frame) => frame.id)
    const anyFrame = project.canvas.frames
      .filter((frame) => frame.screen === target.screen)
      .map((frame) => frame.id)
    return {
      area: 'screens',
      screen: target.screen,
      state: target.state ?? null,
      selection: target.selection ?? [],
      ...selectOnCanvas((frames.length > 0 ? frames : anyFrame).slice(0, 1)),
    }
  }
  if (target.kind === 'system') {
    return {
      pairing: target.pairing,
      start: 'system',
      panels: { ...view.panels, design: true },
    }
  }
  return null
}
