import {
  jsonText,
  toFiles,
  type Pairing,
  type Project,
  type ProjectRegistry,
  type Screen,
} from '@polymorph/project'
import {
  composeTheme,
  emitKotlin,
  emitThemeCSS,
  emitTokenDocumentJSON,
  moreContrastOf,
  resolveTheme,
  type ResolvedTheme,
} from '@polymorph/theme'

import { iconDeclaration } from '../assets/files'
import { screenTitle } from '../screen/names'
import type { Emission } from './emit'
import {
  androidThemeName,
  androidThemePath,
  codePath,
  cssPath,
  DESIGN,
  iosThemePath,
  pairingPhrase,
  pairingsOf,
  palettePath,
  systemPath,
} from './paths'
import { promptFor } from './prompt'
import { targetInfo, TARGETS, type HandoffTarget } from './targets'

/**
 * A handoff's files: what a developer gets for a set of screens. They are written into a ZIP, or
 * into a folder the designer picks, under one folder:
 *
 * - `README.md`: what is here, the system and how to install it on each platform, and the checks.
 * - `PROMPT.md`: the prompt for the developer's coding agent.
 * - `design/`: the design project as Studio keeps it, its comments left out.
 * - `react/`, `vue/`, `svelte/`, `solid/`, `angular/`: each screen's component.
 * - `html/`: the stylesheet of each system the screens wear, for a page with no build.
 * - `ios/`: each screen in SwiftUI, and each system as the token document an iOS app reads.
 * - `android/`: each screen in Compose, and each system as a Kotlin object a Compose app compiles.
 * - `icons.json`, when the project has icons of its own: their declaration for `polymorph icons`.
 *
 * A screen a target cannot draw has no file there; the README and the prompt say why.
 */

export interface HandoffFile {
  path: string
  contents: string | Uint8Array
}

export interface HandoffInput {
  project: Project
  /** The screens handed off, in the order they are listed. */
  screens: readonly Screen[]
  /** Each target's emissions, by screen id. A target left out is not in the handoff. */
  code: Partial<Record<HandoffTarget, ReadonlyMap<string, Emission>>>
  registry: ProjectRegistry
  /** The release of the tools the commands run. */
  version: string
  /** The handoff's folder as the developer finds it, for the paths the README and prompt name. */
  folder: string
}

export type HandoffResult = { ok: true; files: HandoffFile[] } | { ok: false; reason: string }

/** The targets a handoff holds, in the order Studio lists them. */
const targetsOf = (input: HandoffInput): HandoffTarget[] =>
  TARGETS.map((target) => target.id).filter((id) => input.code[id] !== undefined)

/** The theme a pairing resolves to, or why it does not. */
function themeOf(project: Project, pairing: Pairing): ResolvedTheme | string {
  const system = Object.hasOwn(project.systems, pairing.system)
    ? project.systems[pairing.system]
    : undefined
  const palette = Object.hasOwn(project.palettes, pairing.palette)
    ? project.palettes[pairing.palette]
    : undefined
  if (system === undefined || palette === undefined) {
    return `The project no longer has the system “${pairing.system}” or the palette “${pairing.palette}”.`
  }
  try {
    return resolveTheme(composeTheme(system, palette))
  } catch (error) {
    return `The system “${pairing.system}” with “${pairing.palette}” cannot be built yet: ${error instanceof Error ? error.message : String(error)}`
  }
}

/**
 * The Kotlin object a Compose app compiles for a pairing: the theme emitter's object, declared in
 * the app's own module. The emitter writes it for Polymorph's token package, so its header and
 * package line are replaced: the object declares no package, which the app gives it, and imports
 * each theme type it builds from the token package.
 */
export function kotlinTheme(theme: ResolvedTheme, pairing: Pairing): string {
  const source = emitKotlin(theme)
  const start = source.indexOf('\ninternal object ')
  if (start < 0) return source
  const body = source.slice(start + 1)
  const types = [...new Set(body.match(/\bPM[A-Z][A-Za-z]*/g) ?? [])].sort()
  return [
    `// The system “${pairing.system}” with the palette “${pairing.palette}”, written by Polymorph Studio`,
    `// from ${systemPath(pairing)} and ${palettePath(pairing)}. Write it again from Studio when the`,
    '// system changes. It declares no package: give it the package of the folder it goes in.',
    '',
    ...types.map((type) => `import dev.polymorph.tokens.${type}`),
    '',
    body,
  ].join('\n')
}

/** The files each target's theme is written to, for the pairings the screens wear. */
function themeFiles(
  input: HandoffInput,
  targets: readonly HandoffTarget[],
): HandoffFile[] | string {
  const files: HandoffFile[] = []
  const palettes = Object.values(input.project.palettes)
  for (const { pairing } of pairingsOf(input.project, input.screens)) {
    const theme = themeOf(input.project, pairing)
    if (typeof theme === 'string') return theme
    if (targets.includes('elements')) {
      const system = input.project.systems[pairing.system]
      const palette = input.project.palettes[pairing.palette]
      if (system === undefined || palette === undefined) continue
      files.push({
        path: cssPath(pairing),
        contents: emitThemeCSS(theme, moreContrastOf(system, palette, palettes)),
      })
    }
    if (targets.includes('ios')) {
      files.push({
        path: iosThemePath(pairing),
        contents: emitTokenDocumentJSON(theme, { platform: 'ios' }),
      })
    }
    if (targets.includes('android')) {
      files.push({ path: androidThemePath(pairing), contents: kotlinTheme(theme, pairing) })
    }
  }
  return files
}

/** The project's icons of its own, declared for `polymorph icons` from the handoff's top. */
function iconsFile(input: HandoffInput): HandoffFile | null {
  const declared = iconDeclaration(input.project, input.registry)
  const moved = (paths: Record<string, string>) =>
    Object.fromEntries(
      Object.entries(paths).map(([name, path]) => [name, `${DESIGN}/assets/${path}`]),
    )
  const roles = moved(declared.roles)
  const icons = moved(declared.icons)
  if (Object.keys(roles).length === 0 && Object.keys(icons).length === 0) return null
  return { path: 'icons.json', contents: jsonText({ roles, icons }) }
}

const cell = (text: string) => text.replaceAll('|', '\\|')

/** The README: what is here, the system, how each platform installs it, and the checks. */
export function readme(input: HandoffInput, icons: boolean): string {
  const { project, screens, folder, version } = input
  const targets = targetsOf(input)
  const groups = pairingsOf(project, screens)
  const run = `npx -y @metamorph-labs/polymorph@${version}`
  const codeCell = (target: HandoffTarget, screen: Screen) => {
    const emission = input.code[target]?.get(screen.id)
    if (target === 'elements') return 'Written from its design'
    if (emission?.kind === 'refused') return `None: ${cell(emission.reasons[0] ?? '')}`
    return `\`${codePath(target, screen)}\``
  }
  const web = targets.filter(
    (target) => targetInfo(target).group === 'web' && target !== 'elements',
  )
  const lines = [
    `# ${project.manifest.name}: handoff`,
    '',
    `Handed off from Polymorph Studio, with Polymorph ${version}. \`PROMPT.md\` is a prompt for a coding agent that builds these screens into an app.`,
    '',
    '## Screens',
    '',
    `| Screen | ${targets.map((target) => targetInfo(target).label).join(' | ')} |`,
    `| --- | ${targets.map(() => '---').join(' | ')} |`,
    ...screens.map(
      (screen) =>
        `| ${cell(screenTitle(screen.name))} | ${targets.map((target) => codeCell(target, screen)).join(' | ')} |`,
    ),
    '',
    'Each file holds a screen’s composition and bindings only: no state, no data fetching and no style. The app’s container gives it its data and handles its actions. The web files export each state’s data beside the component (`<Name>States`); every screen’s states are in its design file, `design/screens/<name>.json`.',
    '',
    '## The system',
    '',
    ...(groups.length === 1
      ? [
          `The screens wear the system ${pairingPhrase((groups[0] as (typeof groups)[number]).pairing)}.`,
        ]
      : groups.map(
          ({ pairing, screens: wearing }) =>
            `- ${pairingPhrase(pairing)}: ${wearing.map((screen) => screenTitle(screen.name)).join(', ')}`,
        )),
    '',
    ...groups.flatMap(({ pairing }) => [
      `- \`${systemPath(pairing)}\` and \`${palettePath(pairing)}\` are the system and the palette.`,
    ]),
    '',
  ]
  if (web.length > 0) {
    const systems = groups.map(({ pairing }) => `'${folder}/${systemPath(pairing)}'`)
    const palettes = groups.map(({ pairing }) => `'${folder}/${palettePath(pairing)}'`)
    lines.push(
      `**On the web** (${web.map((target) => targetInfo(target).label).join(', ')}), the engine's Vite plugin compiles the system from the design files, named here from the app's root:`,
      '',
      '```ts',
      "import { polymorphTheme } from '@polymorph/engine/vite'",
      '',
      `polymorphTheme({ systems: [${[...new Set(systems)].join(', ')}], palettes: [${[...new Set(palettes)].join(', ')}] })`,
      '```',
      '',
      'and the app imports `virtual:polymorph/theme` before it renders.',
      '',
    )
  }
  if (targets.includes('elements')) {
    const first = (groups[0] as (typeof groups)[number]).pairing
    lines.push(
      `**On a page with no build**, the page links ${groups.map(({ pairing }) => `\`${cssPath(pairing)}\``).join(' and ')} after \`polymorph-base.css\` and names the system on its root: \`<html data-system="${first.system}" data-palette="${first.palette}">\`. Studio writes no HTML for a screen: a page sets a screen's actions and lists from a script beside its markup, so each page is written from its design file.`,
      '',
    )
  }
  if (targets.includes('ios')) {
    lines.push(
      `**On iOS**, the app bundles ${groups.map(({ pairing }) => `\`${iosThemePath(pairing)}\``).join(' and ')}, reads it with \`try PMTheme(tokenDocument: data)\` and installs it at its root with \`.pmTheme(theme)\`.`,
      '',
    )
  }
  if (targets.includes('android')) {
    lines.push(
      `**On Android**, the app compiles ${groups.map(({ pairing }) => `\`${androidThemePath(pairing)}\``).join(' and ')} in its own module, in a package it chooses, and wraps its content in \`ProvidePMTheme(${androidThemeName((groups[0] as (typeof groups)[number]).pairing)}.theme) { … }\`. Polymorph's Compose package reads no token document while the app runs, so the theme is compiled in.`,
      '',
    )
  }
  if (icons) {
    lines.push(
      `**Icons.** \`icons.json\` declares the project's own icons, drawn in \`design/assets/icons/\`. \`${run} icons icons.json\` checks them, and \`--out\` writes the module that registers them.`,
      '',
    )
  }
  lines.push(
    '## Checks',
    '',
    '```sh',
    `${run} project check ${DESIGN}        # the design files`,
    ...(web.length > 0
      ? [
          `${run} validate <file>      # a screen's file, against the red rules`,
          `${run} check src            # the app's source`,
        ]
      : []),
    '```',
    ...(targets.includes('ios')
      ? [
          '',
          'On iOS, the `PolymorphLint` plugin checks each build of a target that names it, and `swift package polymorph-lint` checks on demand.',
        ]
      : []),
    ...(targets.includes('android')
      ? [
          '',
          `On Android, \`lintChecks("com.github.metamorph-labs.polymorph:lint:v${version}")\` in the app module's dependencies adds the checks to \`./gradlew lint\`.`,
        ]
      : []),
    '',
  )
  return lines.join('\n')
}

/** Every file of a handoff, each at its path under the handoff's folder. */
export function handoffFiles(input: HandoffInput): HandoffResult {
  const targets = targetsOf(input)
  const themes = themeFiles(input, targets)
  if (typeof themes === 'string') return { ok: false, reason: themes }

  const files: HandoffFile[] = []
  for (const target of targets) {
    for (const screen of input.screens) {
      const emission = input.code[target]?.get(screen.id)
      if (emission?.kind === 'code') {
        files.push({ path: codePath(target, screen), contents: emission.code })
      }
    }
  }
  files.push(...themes)
  const icons = iconsFile(input)
  if (icons !== null) files.push(icons)
  for (const [path, contents] of toFiles(input.project)) {
    if (path === 'comments.json') continue
    files.push({ path: `${DESIGN}/${path}`, contents })
  }
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

  const prompt = promptFor({
    project: input.project,
    screens: input.screens,
    target: targets.length === 1 ? (targets[0] as HandoffTarget) : 'all',
    folder: input.folder,
    version: input.version,
    targets,
    ...(targets.length === 1 && input.code[targets[0] as HandoffTarget] !== undefined
      ? { emissions: input.code[targets[0] as HandoffTarget] as ReadonlyMap<string, Emission> }
      : {}),
  })
  return {
    ok: true,
    files: [
      { path: 'README.md', contents: readme(input, icons !== null) },
      { path: 'PROMPT.md', contents: prompt },
      ...files,
    ],
  }
}

/** A handoff's files as the ZIP writer takes them, under the handoff's folder. */
export function zipEntries(
  files: readonly HandoffFile[],
  folder: string,
): { path: string; bytes: Uint8Array }[] {
  const encoder = new TextEncoder()
  return files.map((file) => ({
    path: `${folder}/${file.path}`,
    bytes: typeof file.contents === 'string' ? encoder.encode(file.contents) : file.contents,
  }))
}
