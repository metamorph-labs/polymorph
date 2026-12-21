import type { Project, Screen } from '@polymorph/project'

import { screenTitle } from '../screen/names'
import type { Emission } from './emit'
import {
  androidThemeName,
  androidThemePath,
  codePath,
  cssPath,
  designScreenPath,
  DESIGN,
  iosThemePath,
  pairingPhrase,
  pairingsOf,
  palettePath,
  showsImages,
  systemPath,
} from './paths'
import { declared, targetInfo, TARGETS, type HandoffTarget } from './targets'

/**
 * The prompt a designer hands to the developer's coding agent: what the handoff holds, the system
 * its screens wear and how to install it on the target's platform, where each screen's code goes,
 * and the commands that check the work. A developer reads it too, so it says each step once, in
 * order.
 *
 * Every command runs the tools at the release Studio is (`npx -y @metamorph-labs/polymorph@<v>`),
 * so the rules that check the code are the rules the code was written against. The prompt for
 * every target names the folder each target's files are in and leaves the choice to the agent,
 * which can see the app's framework.
 */

export interface PromptInput {
  project: Project
  /** The screens handed off, in the order they are listed. */
  screens: readonly Screen[]
  /** The target the prompt is for, or `all` for a handoff that holds every target. */
  target: HandoffTarget | 'all'
  /** The handoff's folder as the developer finds it: `starter-handoff`, `handoff`. */
  folder: string
  /** The release of the tools the commands run. */
  version: string
  /**
   * Each screen's emission for the prompt's target, by screen id. A screen with no code is named
   * with the reason. Absent for `all`, and for a target whose code is not yet known.
   */
  emissions?: ReadonlyMap<string, Emission>
  /** For `all`: the targets the handoff holds. Every target when absent. */
  targets?: readonly HandoffTarget[]
}

const tool = (version: string) => `npx -y @metamorph-labs/polymorph@${version}`

const at = (folder: string, path: string) => `\`${folder}/${path}\``

const listed = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`

/** The lines that name the system each screen wears. */
function systemLines(input: PromptInput): string[] {
  const { project, screens, folder } = input
  const groups = pairingsOf(project, screens)
  if (groups.length === 1) {
    const { pairing } = groups[0] as (typeof groups)[number]
    return [
      `The screens wear the system ${pairingPhrase(pairing)}: ${at(folder, systemPath(pairing))} and ${at(folder, palettePath(pairing))}. Every colour, size and font comes from it; the code names none.`,
    ]
  }
  return [
    'The screens wear these systems. Every colour, size and font comes from them; the code names none.',
    ...groups.map(
      ({ pairing, screens: wearing }) =>
        `- ${pairingPhrase(pairing)} (${at(folder, systemPath(pairing))}, ${at(folder, palettePath(pairing))}): ${listed(wearing.map((screen) => screenTitle(screen.name)))}`,
    ),
  ]
}

/** The screens that have code for the target, and the ones that do not, with why. */
function split(input: PromptInput): { written: Screen[]; unwritten: [Screen, string][] } {
  const written: Screen[] = []
  const unwritten: [Screen, string][] = []
  for (const screen of input.screens) {
    const emission = input.emissions?.get(screen.id)
    if (emission?.kind === 'refused') unwritten.push([screen, emission.reasons[0] ?? ''])
    else written.push(screen)
  }
  return { written, unwritten }
}

const WEB_INSTALL = (input: PromptInput): string[] => {
  const groups = pairingsOf(input.project, input.screens)
  const systems = [
    ...new Set(groups.map(({ pairing }) => `'${input.folder}/${systemPath(pairing)}'`)),
  ]
  const palettes = [
    ...new Set(groups.map(({ pairing }) => `'${input.folder}/${palettePath(pairing)}'`)),
  ]
  return [
    `Install the system. Compile it with the engine's Vite plugin: \`polymorphTheme({ systems: [${systems.join(', ')}], palettes: [${palettes.join(', ')}] })\` from \`@polymorph/engine/vite\`, and import \`virtual:polymorph/theme\` before the app renders. You may copy the JSON files into the app's source; keep them as they are, since Studio writes them.`,
  ]
}

/** The steps for one web framework's code. */
function webSteps(input: PromptInput, target: HandoffTarget): string[] {
  const info = targetInfo(target)
  const { written } = split(input)
  const example = written[0]
  return [
    `If this repository has no Polymorph skills yet, run \`${tool(input.version)} agents --framework ${target}\` and read the polymorph-setup skill it writes. If the app does not use Polymorph yet, add it for ${info.label} as that skill says.`,
    ...WEB_INSTALL(input),
    `Put each screen's file in the app's source as it is written. It holds the screen's composition and bindings only: no state, no data fetching and no style. Write the container that renders it: it loads the data, passes the props and handles the actions.${example === undefined ? '' : ` \`${example.name}States\` in ${at(input.folder, codePath(target, example))} shows what each prop holds in each state the screen was designed in.`}`,
  ]
}

function checkSteps(input: PromptInput, target: HandoffTarget | 'all'): string[] {
  const run = tool(input.version)
  const design = `${run} project check ${input.folder}/${DESIGN}`
  if (target === 'ios') {
    return [
      'Check your work: build the app with the `PolymorphLint` plugin on its target (or run `swift package polymorph-lint`), which fails on a colour, font or length written out or a platform control where the system has a member.',
      `\`${design}\` checks the design files the code was written from.`,
    ]
  }
  if (target === 'android') {
    return [
      `Check your work: add \`lintChecks("com.github.metamorph-labs.polymorph:lint:v${input.version}")\` to the app module's dependencies and run \`./gradlew lint\`, which fails on a colour, font or length written out or a platform control where the system has a member.`,
      `\`${design}\` checks the design files the code was written from.`,
    ]
  }
  if (target === 'elements') {
    return [
      `Check your work: \`${design}\` checks the design files. No rule reads an HTML page, so compare each page with its screen in the design.`,
    ]
  }
  return [
    [
      'Check your work, and fix each violation by the lawful answer the report names. Never silence a rule with `eslint-disable`:',
      '',
      '   ```sh',
      `   ${run} validate <each file you wrote or copied>`,
      `   ${run} check src`,
      `   ${design}`,
      '   ```',
    ].join('\n'),
  ]
}

function nativeSteps(input: PromptInput, target: 'ios' | 'android'): string[] {
  const { written } = split(input)
  const groups = pairingsOf(input.project, input.screens)
  const run = tool(input.version)
  const setup =
    target === 'ios'
      ? `If the app does not use Polymorph yet, add the Swift package \`https://github.com/metamorph-labs/polymorph\` from \`${input.version}\` with the products \`PolymorphTokens\` and \`PolymorphUI\`. \`${run} agents --native\` writes the skills that cover the rest, among them polymorph-native.`
      : `If the app does not use Polymorph yet, add JitPack (\`maven("https://jitpack.io")\`) and \`implementation("com.github.metamorph-labs.polymorph:tokens:v${input.version}")\` and \`implementation("com.github.metamorph-labs.polymorph:ui:v${input.version}")\`. \`${run} agents --native\` writes the skills that cover the rest, among them polymorph-native.`
  const install =
    target === 'ios'
      ? `Install the system: add ${listed(groups.map(({ pairing }) => at(input.folder, iosThemePath(pairing))))} to the app's bundle, read it with \`try PMTheme(tokenDocument: data)\`, and install it at the app's root with \`.pmTheme(theme)\`.`
      : `Install the system: add ${listed(groups.map(({ pairing }) => at(input.folder, androidThemePath(pairing))))} to the app's module, give it the package of the folder you put it in, and wrap the app's content in \`ProvidePMTheme(${(groups[0] === undefined ? 'Theme' : androidThemeName(groups[0].pairing)) + '.theme'}) { … }\`.`
  const example = written[0]
  const model =
    example === undefined
      ? ''
      : ` \`${declared(target, example.name)}\` in ${at(input.folder, codePath(target, example))} is drawn from its model; each state's data in ${at(input.folder, designScreenPath(example))} (\`states\`) shows what the model holds in that state.`
  return [
    setup,
    install,
    `Add each screen's file to the app as it is written${target === 'android' ? ', and give it the package of its folder' : ''}. Each declares the screen's model, its actions and a stateless view, as the native screen contract says. Write the store that fills the model, its \`loadStatus\` included, and handles the actions.${model}`,
  ]
}

function elementsSteps(input: PromptInput): string[] {
  const run = tool(input.version)
  const groups = pairingsOf(input.project, input.screens)
  const first = groups[0]?.pairing
  return [
    `If this repository has no Polymorph skills yet, run \`${run} agents --framework elements\` and read the polymorph-setup skill. A page with no build loads the elements' files that \`${run} init --framework elements\` copies.`,
    `Install the system: link ${listed(groups.map(({ pairing }) => at(input.folder, cssPath(pairing))))} after \`polymorph-base.css\`${first === undefined ? '' : `, and set \`data-system="${first.system}"\` and \`data-palette="${first.palette}"\` on \`<html>\``}.`,
    `Studio writes no HTML for a screen, because a page sets a screen's actions and lists from a script beside its markup. Write each page from its design file: every member the file names is a \`poly-*\` element, and \`${run} card --framework elements\` lists them with their attributes. Set the data from the page's script; each state's data in the design file (\`states\`) shows what the page holds in that state.`,
  ]
}

/** The targets a handoff for every target holds. */
const heldTargets = (input: PromptInput): readonly HandoffTarget[] =>
  input.targets ?? TARGETS.map((each) => each.id)

/** How each platform the handoff holds installs the system, in one step. */
function installAll(input: PromptInput): string {
  const held = heldTargets(input)
  const groups = pairingsOf(input.project, input.screens)
  const ways: string[] = []
  if (held.some((each) => targetInfo(each).group === 'web' && each !== 'elements')) {
    ways.push("a web app compiles it with the engine's Vite plugin from the design files")
  }
  if (held.includes('elements')) {
    ways.push(
      `a page with no build links ${listed(groups.map(({ pairing }) => at(input.folder, cssPath(pairing))))}`,
    )
  }
  if (held.includes('ios')) {
    ways.push(
      `an iOS app reads ${listed(groups.map(({ pairing }) => at(input.folder, iosThemePath(pairing))))} with \`PMTheme(tokenDocument:)\``,
    )
  }
  if (held.includes('android')) {
    ways.push(
      `a Compose app compiles ${listed(groups.map(({ pairing }) => at(input.folder, androidThemePath(pairing))))}`,
    )
  }
  return `Install the system: ${ways.join('; ')}. \`${input.folder}/README.md\` says how, for each.`
}

/** The files the prompt names for its target. */
function holdsLines(input: PromptInput, target: HandoffTarget | 'all'): string[] {
  const { folder, screens } = input
  const lines: string[] = []
  if (target === 'all') {
    const held = heldTargets(input)
    const coded = TARGETS.filter((each) => each.id !== 'elements' && held.includes(each.id))
    if (coded.length > 0) {
      lines.push(
        `- Each screen's code, one folder per framework: ${coded
          .map((each) => `${at(folder, `${each.folder}/`)} (${each.label})`)
          .join(
            ', ',
          )}. Use the folder for this app's framework. \`${folder}/README.md\` lists any screen a framework has no code for, and why.`,
      )
    }
    if (held.includes('elements')) {
      lines.push(
        `- ${at(folder, 'html/')}: the system's stylesheet for a page with no build, whose pages are written from the design files.`,
      )
    }
  } else if (target === 'elements') {
    lines.push(
      `- ${listed(screens.map((screen) => at(folder, designScreenPath(screen))))}: each screen's design, to write its page from.`,
    )
  } else {
    const { written, unwritten } = split(input)
    if (written.length > 0) {
      lines.push(
        `- ${listed(written.map((screen) => at(folder, codePath(target, screen))))}: each screen in ${targetInfo(target).label}, written from the design.`,
      )
    }
    for (const [screen, why] of unwritten) {
      lines.push(
        `- ${screenTitle(screen.name)} has no ${targetInfo(target).label} code: ${why} Build it from ${at(folder, designScreenPath(screen))} with the members \`${tool(input.version)} card --platform ${target === 'ios' || target === 'android' ? target : 'web'}\` lists.`,
      )
    }
  }
  lines.push(
    `- \`${folder}/${DESIGN}/\`: the design project the code was written from: its screens and their states, blocks, systems, palettes and assets.`,
  )
  if (showsImages(input.project, screens)) {
    lines.push(
      `- The screens show images by their paths in the design project (\`assets/images/…\`). Copy \`${folder}/${DESIGN}/assets/images/\` to where the app serves files, and keep the paths.`,
    )
  }
  return lines
}

/** The prompt, as text to paste into an agent. */
export function promptFor(input: PromptInput): string {
  const { target, project, screens } = input
  const names = listed(screens.map((screen) => `“${screenTitle(screen.name)}”`))
  const where =
    target === 'all'
      ? 'this app'
      : target === 'ios' || target === 'android'
        ? `this ${targetInfo(target).platform} app, with Polymorph's ${targetInfo(target).label} members`
        : target === 'elements'
          ? 'this site, as pages with no build, with Polymorph’s elements'
          : `this ${targetInfo(target).label} app`
  const steps =
    target === 'all'
      ? [
          `If this repository has no Polymorph skills yet, run \`${tool(input.version)} agents\` and read the polymorph-setup skill. If the app does not use Polymorph yet, add it as that skill says.`,
          installAll(input),
          "Put each screen's file in the app as it is written, and write the container or store that gives it its data and handles its actions.",
        ]
      : target === 'ios' || target === 'android'
        ? nativeSteps(input, target)
        : target === 'elements'
          ? elementsSteps(input)
          : webSteps(input, target)
  const checks = checkSteps(input, target === 'all' ? 'react' : target)
  return [
    `Build ${screens.length === 1 ? 'the screen' : 'the screens'} ${names} of the design “${project.manifest.name}” into ${where}. The design handoff is in \`${input.folder}/\`.`,
    '',
    'The handoff holds:',
    ...holdsLines(input, target),
    '',
    ...systemLines(input),
    '',
    'Steps:',
    ...[...steps, ...checks].map((step, index) => `${String(index + 1)}. ${step}`),
    '',
  ].join('\n')
}
