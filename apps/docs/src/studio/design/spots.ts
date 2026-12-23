import type { Control, DocumentPath, Palette, ReadabilityFault, System } from '@polymorph/project'
import {
  CONTROL_HEIGHT_PX,
  INSET_ASSIGNMENT_CLASSES,
  RADIUS_ASSIGNMENT_CLASSES,
  SHADOW_ASSIGNMENT_CLASSES,
  type Mode,
} from '@polymorph/theme'

/**
 * Where the design panel draws each setting, and so where a fault the readability verdict names
 * is shown: beside the setting that causes it, not in a list far away.
 *
 * A spot is one control of the panel: its id, the group it sits in (the simple controls, or one
 * category of "More controls") and the fields of the system or the palette it changes. The core's
 * verdict names, for each fault, the fields behind it in the order they cause it
 * (`readability` in `@polymorph/project`), and `placeFaults` puts the fault beside the first of
 * them the panel draws.
 */

/** The categories of "More controls", in the order the panel lists them. */
export const CATEGORIES = [
  'colour',
  'corners',
  'spacing',
  'depth',
  'type',
  'focus',
  'details',
  'exceptions',
  'about',
] as const
export type Category = (typeof CATEGORIES)[number]

/** A field of the system or the palette a spot changes. */
export interface Target {
  document: 'system' | 'palette'
  path: DocumentPath
}

export interface Spot {
  id: string
  group: 'simple' | Category
  targets: Target[]
}

const system = (...path: DocumentPath): Target => ({ document: 'system', path })
const palette = (...path: DocumentPath): Target => ({ document: 'palette', path })
const spot = (id: string, group: Spot['group'], ...targets: Target[]): Spot => ({
  id,
  group,
  targets,
})

/** The simple controls, in the order the panel draws them. */
export const SIMPLE_SPOTS: readonly Spot[] = [
  spot('accent', 'simple', palette('accentHue')),
  spot('brand', 'simple', palette('pins', 'light', 'accent.bg')),
  spot('tint', 'simple', palette('neutralTint')),
  spot('corners', 'simple', system('axes', 'geometry')),
  spot('spacing', 'simple', system('axes', 'density')),
  spot('type-style', 'simple', system('axes', 'typePersonality')),
  spot('type-size', 'simple', system('overrides', 'type', 'base')),
  spot('font-body', 'simple', system('fonts', 'body')),
  spot('font-display', 'simple', system('fonts', 'display')),
  spot('font-mono', 'simple', system('fonts', 'mono')),
  spot('depth', 'simple', system('axes', 'depth')),
  spot('contrast', 'simple', system('axes', 'contrastTemperament')),
  spot('motion', 'simple', system('axes', 'motionTemperament')),
  spot('mode', 'simple', system('defaultMode')),
]

/** A pinned colour's spot id. */
export const pinSpot = (mode: Mode, role: string) => `pin:${mode}:${role}`

/** A member exception's spot id, by its place in the system's list. */
export const exceptionSpot = (index: number) => `exception:${String(index)}`

const SIZES = ['sm', 'md', 'lg'] as const
const SPACE = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const

/**
 * The spots of "More controls" for a pairing: the fixed ones, one per colour the palette pins
 * and one per member exception the system declares.
 */
export function advancedSpots(edited: System, painted: Palette): Spot[] {
  const pins = (['light', 'dark'] as const).flatMap((mode) =>
    Object.keys(painted.pins?.[mode] ?? {}).map((role) =>
      spot(pinSpot(mode, role), 'colour', palette('pins', mode, role)),
    ),
  )
  const exceptions = (edited.overrides?.exceptions ?? []).map((_, index) =>
    spot(exceptionSpot(index), 'exceptions', system('overrides', 'exceptions', index)),
  )
  return [
    spot('strategy', 'colour', system('axes', 'colorStrategy')),
    spot('strength', 'colour', palette('chromaBudget')),
    spot('gradient-hue', 'colour', palette('gradientHue')),
    spot('neutral-hue', 'colour', palette('neutralHue')),
    ...pins,
    spot('pin-new', 'colour', palette('pins')),
    spot('more-contrast', 'colour', palette('moreContrast')),
    ...SIZES.map((step) => spot(`radius-${step}`, 'corners', system('overrides', 'radius', step))),
    ...RADIUS_ASSIGNMENT_CLASSES.map((cls) =>
      spot(`assign-radius-${cls}`, 'corners', system('overrides', 'assign', 'radius', cls)),
    ),
    ...SPACE.map((step) => spot(`space-${step}`, 'spacing', system('overrides', 'space', step))),
    ...INSET_ASSIGNMENT_CLASSES.map((cls) =>
      spot(`assign-inset-${cls}`, 'spacing', system('overrides', 'assign', 'inset', cls)),
    ),
    ...(Object.keys(CONTROL_HEIGHT_PX) as (keyof typeof CONTROL_HEIGHT_PX)[]).map((size) =>
      spot(`height-${size}`, 'spacing', system('overrides', 'controlHeight', size)),
    ),
    spot('shadow-throw', 'depth', system('overrides', 'shadow', 'throw')),
    ...SHADOW_ASSIGNMENT_CLASSES.map((cls) =>
      spot(`assign-shadow-${cls}`, 'depth', system('overrides', 'assign', 'shadow', cls)),
    ),
    spot('texture', 'depth', system('axes', 'ornament')),
    spot('font-heading', 'type', system('fonts', 'heading')),
    spot('display-italic', 'type', system('fonts', 'display', 'style')),
    spot('type-ratio', 'type', system('overrides', 'type', 'ratio')),
    spot('type-sm', 'type', system('overrides', 'type', 'sm')),
    spot('type-xs', 'type', system('overrides', 'type', 'xs')),
    spot('title-weight', 'type', system('overrides', 'type', 'titleWeight')),
    spot('display-weight', 'type', system('overrides', 'type', 'displayWeight')),
    spot('label-weight', 'type', system('overrides', 'type', 'labelWeight')),
    spot('overline', 'type', system('overrides', 'type', 'overline')),
    spot('focus-width', 'focus', system('overrides', 'focus', 'width')),
    spot('focus-offset', 'focus', system('overrides', 'focus', 'offset')),
    spot('focus-field', 'focus', system('overrides', 'focus', 'field')),
    spot('hover', 'details', system('overrides', 'hover', 'unfilled')),
    spot('chip', 'details', system('overrides', 'chip', 'on')),
    spot('nav', 'details', system('overrides', 'nav', 'current')),
    spot('rail', 'details', system('overrides', 'shell', 'rail')),
    spot('numeric', 'details', system('overrides', 'numeric', 'align')),
    ...exceptions,
    spot('exception-new', 'exceptions', system('overrides', 'exceptions')),
    spot('register', 'about', system('register')),
  ]
}

const same = (a: DocumentPath, b: DocumentPath) =>
  a.length === b.length && a.every((key, index) => String(key) === String(b[index]))

const startsWith = (path: DocumentPath, head: DocumentPath) =>
  head.length <= path.length && same(path.slice(0, head.length), head)

/**
 * Whether a field a fault names is the field a spot changes. A fault may name a field inside the
 * spot's (`overrides.focus.offset` for the focus offset) or a group of fields around it
 * (`overrides.shadow` for the shadow's reach). A group is two keys deep at least, because a fault
 * that names only `axes` or a whole palette says no more than that the pairing is at fault, and
 * that is said at the top of the panel.
 */
function reaches(control: Control, target: Target): boolean {
  if (control.document !== target.document) return false
  if (startsWith(control.path, target.path)) return true
  return control.path.length >= 2 && startsWith(target.path, control.path)
}

/** Where each fault is shown: by spot id, and the faults no spot draws. */
export interface Placed {
  bySpot: ReadonlyMap<string, readonly ReadabilityFault[]>
  /** Faults that name no field the panel draws, shown with the count at the top. */
  unplaced: readonly ReadabilityFault[]
}

/**
 * Places each fault beside one spot. A pinned colour is the cause of its own fault, so a fault
 * that names a pin is shown at the pin. Otherwise the fault goes to the first field it names
 * that a simple control changes, so most faults are in sight without opening "More controls";
 * failing that, to the first field it names that an advanced control changes.
 */
export function placeFaults(faults: readonly ReadabilityFault[], spots: readonly Spot[]): Placed {
  const bySpot = new Map<string, ReadabilityFault[]>()
  const unplaced: ReadabilityFault[] = []
  const simple = spots.filter((candidate) => candidate.group === 'simple')
  const advanced = spots.filter((candidate) => candidate.group !== 'simple')
  const find = (control: Control, among: readonly Spot[]) =>
    among.find((candidate) => candidate.targets.some((target) => reaches(control, target)))
  for (const fault of faults) {
    const pinned = fault.controls.find(
      (control) => control.document === 'palette' && control.path[0] === 'pins',
    )
    let found = pinned === undefined ? undefined : find(pinned, advanced)
    for (const control of fault.controls) found ??= find(control, simple)
    for (const control of fault.controls) found ??= find(control, advanced)
    if (found === undefined) unplaced.push(fault)
    else bySpot.set(found.id, [...(bySpot.get(found.id) ?? []), fault])
  }
  return { bySpot, unplaced }
}

/** How many of the faults sit in each category of "More controls". */
export function faultsByCategory(placed: Placed, spots: readonly Spot[]): Map<Category, number> {
  const counts = new Map<Category, number>()
  for (const candidate of spots) {
    if (candidate.group === 'simple') continue
    const held = placed.bySpot.get(candidate.id)?.length ?? 0
    if (held > 0) counts.set(candidate.group, (counts.get(candidate.group) ?? 0) + held)
  }
  return counts
}
