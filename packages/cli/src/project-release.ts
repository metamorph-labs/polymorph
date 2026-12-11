import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { PUBLISHED_NAMES, TOOLS_PACKAGE } from '@polymorph/registry'

import { commandLine, projectManager } from './agents'
import { readManifest } from './manifest'

/**
 * The release of polymorph a project holds, and the line that says so when it
 * is not the release the tools are.
 *
 * Every command a skill names, and the plugin's server, run the tools at one
 * release, and the card and every answer are that release's. A project that
 * installed another one has other members: an older one lacks the newest, a
 * newer one has members an older card does not name. The tools still answer,
 * and the line says which releases differ and the command that moves the
 * project, or that runs the tools at the project's release. A directory that
 * holds no polymorph gets no line.
 */

/** Where a project's release was read. */
export interface ProjectRelease {
  /** The release, `1.0.20`. */
  version: string
  /** What it was read from, as a person finds it: `node_modules/@polymorph/react-ui`. */
  from: string
  /** The project installs the packages; `false` when its members are vendored or loaded with no build. */
  packages: boolean
}

/** Whether release `a` is newer than release `b`: by major, minor and patch, then a release over its prerelease. */
export function newerRelease(a: string, b: string): boolean {
  const parse = (version: string) => {
    const [core = '', pre] = version.split('-', 2)
    return { parts: core.split('.').map((part) => Number.parseInt(part, 10) || 0), pre }
  }
  const left = parse(a)
  const right = parse(b)
  for (let index = 0; index < 3; index += 1) {
    const difference = (left.parts[index] ?? 0) - (right.parts[index] ?? 0)
    if (difference !== 0) return difference > 0
  }
  if (left.pre === undefined || right.pre === undefined)
    return left.pre === undefined && right.pre !== undefined
  return left.pre.localeCompare(right.pre, 'en', { numeric: true }) > 0
}

/** The name of the tools package as a project lists it: `@metamorph-labs/polymorph`. */
const TOOLS_NAME = PUBLISHED_NAMES[TOOLS_PACKAGE] as string

/**
 * The packages that say which release a project is on, in the order they are
 * asked: the vocabularies, whose members the card names, then the other
 * packages, then the tools, which a project can move on their own.
 */
const ASKED: readonly string[] = [
  ...Object.keys(PUBLISHED_NAMES).filter((name) => name.endsWith('-ui')),
  ...Object.keys(PUBLISHED_NAMES).filter((name) => !name.endsWith('-ui') && name !== TOOLS_PACKAGE),
  TOOLS_PACKAGE,
]

/** Both names a package can be installed under: its own, and the one it is published as. */
const namesOf = (name: string): string[] => [
  ...new Set([name, PUBLISHED_NAMES[name] as string].filter((each) => each !== undefined)),
]

/** A JSON object read from `path`, or `null`. */
function jsonAt(path: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/** The dependencies a `package.json` declares, runtime and development, by name. */
function declared(root: string): { name: string; spec: string; dev: boolean }[] {
  const manifest = jsonAt(resolve(root, 'package.json'))
  if (manifest === null) return []
  return (['dependencies', 'devDependencies'] as const).flatMap((field) => {
    const entries = manifest[field]
    if (entries === null || typeof entries !== 'object') return []
    return Object.entries(entries as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([name, spec]) => ({ name, spec, dev: field === 'devDependencies' }))
  })
}

/** The workspace name a declared package is, under either of its names, or `undefined`. */
function workspaceName(name: string): string | undefined {
  if (Object.hasOwn(PUBLISHED_NAMES, name)) return name
  return Object.keys(PUBLISHED_NAMES).find((each) => PUBLISHED_NAMES[each] === name)
}

/** The lowest release a range admits, for `1.0.20`, `^1.0.20`, `~1.0.20` and `npm:<name>@^1.0.20`. */
function floorOf(spec: string): { version: string; operator: '' | '^' | '~' } | null {
  const range = spec.startsWith('npm:') ? spec.slice(spec.lastIndexOf('@') + 1) : spec
  const match = /^([~^]?)(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.exec(range.trim())
  if (match === null) return null
  return { operator: match[1] as '' | '^' | '~', version: match[2] as string }
}

/** Whether a range of the forms `floorOf` reads admits `version`. */
function admits(floor: { version: string; operator: '' | '^' | '~' }, version: string): boolean {
  if (floor.operator === '') return floor.version === version
  if (newerRelease(floor.version, version)) return false
  const [major, minor] = floor.version.split('.')
  const [toMajor, toMinor] = version.split('.')
  if (major !== toMajor) return false
  return floor.operator === '^' || minor === toMinor
}

/**
 * The release a project holds, or `null` when it holds no polymorph:
 *
 * 1. the release its vendoring manifest (`polymorph.json`) was written at, for
 *    members vendored or loaded with no build;
 * 2. the release installed in `node_modules`, the vocabulary's first;
 * 3. the range its `package.json` names, when nothing is installed. A range is
 *    taken only when it does not admit `tools` (the tools' release), because a
 *    project that has not installed yet gets the newest release its range admits.
 */
export function projectRelease(root: string, tools: string): ProjectRelease | null {
  let vendored = null
  try {
    vendored = readManifest(root)
  } catch {
    // A manifest that cannot be read says nothing here; `add` and `update` report it.
  }
  if (vendored !== null) {
    return { version: vendored.version, from: 'polymorph.json', packages: false }
  }

  for (const name of ASKED) {
    for (const installed of namesOf(name)) {
      const version = jsonAt(resolve(root, 'node_modules', installed, 'package.json'))?.['version']
      if (typeof version === 'string') {
        return { version, from: `node_modules/${installed}`, packages: true }
      }
    }
  }

  const dependencies = declared(root)
  for (const name of ASKED) {
    const dependency = dependencies.find((each) => workspaceName(each.name) === name)
    if (dependency === undefined) continue
    const floor = floorOf(dependency.spec)
    if (floor === null) return null
    if (admits(floor, tools)) return null
    return { version: floor.version, from: 'package.json', packages: true }
  }
  return null
}

/**
 * The command that moves the project's packages to `version`, in its package
 * manager: each polymorph package `package.json` declares, under the name and
 * the alias it is declared with, runtime and development ones apart.
 */
function moveCommand(root: string, version: string): string | null {
  const manager = projectManager(root, 'npm')
  const add = manager === 'npm' ? 'npm install' : `${manager} add`
  const wanted = declared(root).flatMap((dependency) => {
    const name = workspaceName(dependency.name)
    if (name === undefined) return []
    const target = dependency.spec.startsWith('npm:')
      ? `npm:${dependency.spec.slice(4, dependency.spec.lastIndexOf('@'))}@^${version}`
      : `^${version}`
    return [{ written: `${dependency.name}@${target}`, dev: dependency.dev }]
  })
  const runtime = wanted.filter((each) => !each.dev).map((each) => each.written)
  const dev = wanted.filter((each) => each.dev).map((each) => each.written)
  const commands = [
    ...(runtime.length > 0 ? [`${add} ${runtime.join(' ')}`] : []),
    ...(dev.length > 0 ? [`${add} -D ${dev.join(' ')}`] : []),
  ]
  return commands.length > 0 ? commands.join(' && ') : null
}

/**
 * The line that says the project's release is not the tools', or `null` when
 * they match or the directory holds no polymorph. `tools` is the tools'
 * release, and `words` the command the line offers to run at the project's
 * release instead, after the package: `['card', '--framework', 'vue']`, or
 * `['mcp', '--project', '.']`.
 */
export function releaseNote(root: string, tools: string, words: readonly string[]): string | null {
  const project = projectRelease(root, tools)
  if (project === null || project.version === tools) return null
  const run = commandLine({
    command: 'npx',
    args: ['-y', `${TOOLS_NAME}@${project.version}`, ...words],
  })
  const atProject = `\`${run}\``
  const heading =
    `polymorph: this project is on polymorph ${project.version} (${project.from}), and these ` +
    `tools are ${tools}`
  if (newerRelease(project.version, tools)) {
    return `${heading}, an older release. To answer for the project's release, run ${atProject}.`
  }
  const moves = [
    ...(project.packages ? [moveCommand(root, tools)] : []),
    ...(existsSync(resolve(root, 'polymorph.json'))
      ? [`npx -y ${TOOLS_NAME}@${tools} update`]
      : []),
  ].filter((each): each is string => each !== null)
  const move = moves.length > 0 ? `move the project with \`${moves.join(' && ')}\`, or ` : ''
  return `${heading}, whose answers can name members ${project.version} lacks: ${move}run ${atProject}.`
}

/**
 * What the MCP server adds to its instructions when its project is on another
 * release: the note, as a paragraph of its own, or nothing. A server started
 * with no project (`--read-only`, as the plugin starts it) has none to read.
 */
export function releaseInstruction(project: string | undefined, tools: string): string {
  if (project === undefined) return ''
  const note = releaseNote(project, tools, ['mcp', '--project', '.'])
  return note === null ? '' : `\n\n${note.replace(/^polymorph: /, '')}`
}
