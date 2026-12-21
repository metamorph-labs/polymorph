import {
  nodesOf,
  oneOffs,
  pairingOf,
  tokenTable,
  type Pairing,
  type Project,
  type ProjectRegistry,
  type ScreenValue,
} from '@polymorph/project'
import {
  composeTheme,
  emitThemeCSS,
  moreContrastOf,
  resolveTheme,
  type Palette,
  type System,
} from '@polymorph/theme'

import {
  CLASS_WORDS,
  CONTRAST,
  CORNERS,
  DEPTH,
  FAMILY_WORDS,
  familyName,
  hueWords,
  MODE,
  MOTION,
  PIN_WORDS,
  RADIUS_STEP_WORDS,
  SHADOW_STEP_WORDS,
  SPACING,
  STRATEGY,
  STRENGTH,
  TEXTURE,
  TYPE_STYLE,
} from '../design/words'
import { oneOffWords, placeWords } from '../oneoff/words'
import { screenTitle } from '../screen/names'
import { pairingsInUse } from './health'

/**
 * The system guide: a page that says what a project's design system is, written from the project
 * in the browser. It names each system's choices and fonts, each palette's colours, every token's
 * value for each pairing in use, the members the screens use, the exceptions the systems declare
 * and the one-offs the screens make, each with its reason, and the screens.
 *
 * The guide is a model first (`systemGuide`), and two writers make a file of it: Markdown, which a
 * repository or a wiki keeps, and HTML, a page that wears the project's own main system.
 */

export interface GuideSystem {
  name: string
  /** The system's own description, when it has one. */
  register?: string
  /** Each choice, in a designer's words: ["Corners", "Soft"]. */
  choices: [string, string][]
  /** Each font slot and the family it names: ["Body", "Geist Variable"]. */
  fonts: [string, string][]
  /** Member exceptions: the member, what it changes, and why. */
  exceptions: { member: string; change: string; because: string }[]
  /** The screens that wear it, by title. */
  screens: string[]
}

export interface GuidePalette {
  name: string
  choices: [string, string][]
  /** Colours the palette pins: the role in words, the mode and the colour. */
  pins: { role: string; mode: 'light' | 'dark'; color: string }[]
  screens: string[]
}

export interface GuideTokenRow {
  name: string
  light: string
  dark: string
  /** Where the value comes from, in words. */
  source: string
}

export interface GuideTokens {
  pairing: Pairing
  /** Families in words, each with its rows; empty with `fault` when the pairing does not resolve. */
  families: { family: string; rows: GuideTokenRow[] }[]
  fault?: string
}

export interface GuideMember {
  name: string
  count: number
  screens: string[]
}

export interface GuideOneOff {
  member: string
  change: string
  where: string
  because: string
  /** The rung, in words. */
  kind: string
}

export interface GuideScreen {
  title: string
  name: string
  purpose: string
  pairing: Pairing
  states: string[]
}

export interface SystemGuide {
  project: string
  version: string
  main: Pairing
  systems: GuideSystem[]
  palettes: GuidePalette[]
  tokens: GuideTokens[]
  members: GuideMember[]
  oneOffs: GuideOneOff[]
  screens: GuideScreen[]
}

const SOURCE_WORDS = { derived: 'Derived', override: 'Override', pin: 'Pinned' } as const

const SLOT_WORDS: Record<string, string> = {
  body: 'Body',
  heading: 'Headings',
  display: 'Display',
  mono: 'Code',
}

const RUNG_WORDS: Record<2 | 3 | 4, string> = {
  2: 'A scope',
  3: 'A patch',
  4: 'Drawn by hand',
}

const kebabToPascal = (slug: string) =>
  slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')

const screensWearing = (project: Project, test: (pairing: Pairing) => boolean) =>
  project.manifest.screens.flatMap((id) => {
    const screen = project.screens[id]
    return screen !== undefined && test(pairingOf(project, screen))
      ? [screenTitle(screen.name)]
      : []
  })

function systemOf(project: Project, name: string, system: System): GuideSystem {
  const axes = system.axes
  const choices: [string, string][] = [
    ['Corners', CORNERS[axes.geometry].label],
    ['Depth', DEPTH[axes.depth].label],
    ['Spacing', SPACING[axes.density].label],
    ['Contrast', CONTRAST[axes.contrastTemperament].label],
    ['Type', TYPE_STYLE[axes.typePersonality].label],
    ['Colour', STRATEGY[axes.colorStrategy].label],
    ['Motion', MOTION[axes.motionTemperament].label],
    ['Texture', TEXTURE[axes.ornament].label],
    ['Mode', MODE[system.defaultMode].label],
  ]
  const fonts = Object.entries(system.fonts).flatMap(([slot, spec]): [string, string][] =>
    spec === undefined ? [] : [[SLOT_WORDS[slot] ?? slot, spec.family]],
  )
  const exceptions = (system.overrides?.exceptions ?? []).map((exception) => {
    const steps: Record<string, string> =
      exception.family === 'radius'
        ? RADIUS_STEP_WORDS
        : exception.family === 'shadow'
          ? SHADOW_STEP_WORDS
          : {}
    const step = steps[String(exception.step)] ?? String(exception.step)
    const where = CLASS_WORDS[`${exception.family}/${exception.class}`] ?? exception.class
    return {
      member: kebabToPascal(exception.component),
      change: `${FAMILY_WORDS[exception.family]} of ${where.toLowerCase()}: ${step}`,
      because: exception.because,
    }
  })
  return {
    name,
    ...(system.register === undefined ? {} : { register: system.register }),
    choices,
    fonts,
    exceptions,
    screens: screensWearing(project, (pairing) => pairing.system === name),
  }
}

function paletteOf(project: Project, name: string, palette: Palette): GuidePalette {
  const choices: [string, string][] = [
    ['Accent', hueWords(palette.accentHue)],
    ['Colour strength', STRENGTH[palette.chromaBudget].label],
    ...(palette.neutralHue === undefined
      ? []
      : [['Grey hue', hueWords(palette.neutralHue)] as [string, string]]),
    ...(palette.moreContrast === undefined
      ? []
      : [['More contrast', `The palette “${palette.moreContrast}”`] as [string, string]]),
  ]
  const pins = (['light', 'dark'] as const).flatMap((mode) =>
    Object.entries(palette.pins?.[mode] ?? {}).map(([role, color]) => ({
      role: PIN_WORDS[role as keyof typeof PIN_WORDS] ?? role,
      mode,
      color: String(color),
    })),
  )
  return {
    name,
    choices,
    pins,
    screens: screensWearing(project, (pairing) => pairing.palette === name),
  }
}

function tokensOf(project: Project, pairing: Pairing, registry: ProjectRegistry): GuideTokens {
  const result = tokenTable(project, pairing, registry)
  if (!result.ok) {
    return {
      pairing,
      families: [],
      fault: result.faults.map((fault) => fault.message.replaceAll('`', '')).join('; '),
    }
  }
  const dark = new Map(result.table.dark.map((row) => [row.name, row]))
  const groups = new Map<string, GuideTokenRow[]>()
  for (const row of result.table.light) {
    const night = dark.get(row.name)
    const source =
      row.source === night?.source || night === undefined
        ? SOURCE_WORDS[row.source]
        : `${SOURCE_WORDS[row.source]}, dark: ${SOURCE_WORDS[night.source].toLowerCase()}`
    const rows = groups.get(row.family) ?? []
    rows.push({ name: row.name, light: row.value, dark: night?.value ?? row.value, source })
    groups.set(row.family, rows)
  }
  return {
    pairing,
    families: [...groups.entries()]
      .map(([family, rows]) => ({ family: familyName(family), rows }))
      .sort((a, b) => a.family.localeCompare(b.family, 'en')),
  }
}

/** The vocabulary's members each screen draws, counted through the blocks it places. */
function membersOf(project: Project, registry: ProjectRegistry): GuideMember[] {
  const known = new Set(registry.components.map((component) => component.name))
  const counts = new Map<string, { count: number; screens: Set<string> }>()
  const walk = (value: ScreenValue, screen: string, inside: readonly string[]) => {
    for (const { node } of nodesOf(value)) {
      if ('$block' in node) {
        const block = project.blocks[node.$block]
        if (block !== undefined && !inside.includes(block.id)) {
          walk(block.root, screen, [...inside, block.id])
        }
        continue
      }
      const member = node.component.split('.')[0] as string
      if (!known.has(member)) continue
      const held = counts.get(member) ?? { count: 0, screens: new Set<string>() }
      held.count += 1
      held.screens.add(screen)
      counts.set(member, held)
    }
  }
  for (const id of project.manifest.screens) {
    const screen = project.screens[id]
    if (screen !== undefined) walk(screen.root, screenTitle(screen.name), [])
  }
  return [...counts.entries()]
    .map(([name, { count, screens }]) => ({ name, count, screens: [...screens] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'en'))
}

/** The guide's model, from the project. */
export function systemGuide(
  project: Project,
  registry: ProjectRegistry,
  version: string,
): SystemGuide {
  const sortedNames = (record: Record<string, unknown>) =>
    Object.keys(record).sort((a, b) => a.localeCompare(b, 'en'))
  return {
    project: project.manifest.name,
    version,
    main: project.manifest.main,
    systems: sortedNames(project.systems).map((name) =>
      systemOf(project, name, project.systems[name] as System),
    ),
    palettes: sortedNames(project.palettes).map((name) =>
      paletteOf(project, name, project.palettes[name] as Palette),
    ),
    tokens: pairingsInUse(project).map((pairing) => tokensOf(project, pairing, registry)),
    members: membersOf(project, registry),
    oneOffs: oneOffs(project).map((place) => ({
      member: place.member,
      change: oneOffWords(place),
      where: placeWords(project, place),
      because: place.because,
      kind: RUNG_WORDS[place.rung],
    })),
    screens: project.manifest.screens.flatMap((id) => {
      const screen = project.screens[id]
      if (screen === undefined) return []
      return [
        {
          title: screenTitle(screen.name),
          name: screen.name,
          purpose: screen.purpose,
          pairing: pairingOf(project, screen),
          states: (screen.states ?? []).map((state) => state.name),
        },
      ]
    }),
  }
}

/** The guide's file name, without its extension: the project's name and "system guide". */
export const guideName = (guide: Pick<SystemGuide, 'project'>): string =>
  `${guide.project} system guide`

/**
 * The stylesheet the HTML guide wears: the engine's sheet for the project's main pairing, or none
 * when the pairing does not resolve, which leaves the page in the browser's own styles.
 */
export function guideStylesheet(project: Project): string {
  const { system: systemName, palette: paletteName } = project.manifest.main
  const system = project.systems[systemName]
  const palette = project.palettes[paletteName]
  if (system === undefined || palette === undefined) return ''
  try {
    return emitThemeCSS(
      resolveTheme(composeTheme(system, palette)),
      moreContrastOf(system, palette, Object.values(project.palettes)),
    )
  } catch {
    return ''
  }
}
