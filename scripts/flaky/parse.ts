import { posix } from 'node:path'

/**
 * The failed tests of a run, read from a gate log or from vitest's JSON report.
 *
 * A log names each failure on a line vitest writes as ` FAIL  |<project> (<engine>)| <file> >
 * <suite> > … > <test>`, the project's engine left out for the `logic` project, the file relative
 * to the project's root. A verbose run writes ` × |<project>| …` with the test's time after it. A
 * file that failed before any test ran is written with no test, as `<file> [ <path> ]`, and is
 * read as a failure of the whole file.
 *
 * The JSON report names no project, so the project is found from the file's path by the projects'
 * include patterns, and an engine given with `--engine` names a Firefox or WebKit twin.
 */

export interface Failure {
  project: string
  /** Repository-relative. */
  file: string
  /** The names from the outermost suite to the test, or none for a file that failed to load. */
  names: string[]
}

export interface ProjectRoot {
  name: string
  /** Repository-relative: where vitest prints the project's paths from. */
  root: string
}

// The colour codes vitest writes when its output is a terminal.
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g')

const LINE = /^\s*(?:FAIL|×)\s+\|([\w-]+)(?: \((\w+)\))?\|\s+(.+?)\s*$/

/** The test's own text, without the time a verbose run writes after it. */
const withoutTime = (text: string) => text.replace(/\s+\d+(?:\.\d+)?m?s$/, '').replace(/\s+>$/, '')

/** The repository-relative path of a file a project prints relative to its root. */
export function repositoryPath(file: string, project: string, roots: ProjectRoot[]): string {
  const root = roots.find((entry) => entry.name === project)?.root ?? '.'
  return posix.normalize(posix.join(root, file))
}

/** Every failure a log names, once each, in the order of first mention. */
export function parseLog(text: string, roots: ProjectRoot[]): Failure[] {
  const seen = new Map<string, Failure>()
  for (const raw of text.split('\n')) {
    const match = LINE.exec(raw.replace(ANSI, ''))
    if (!match) continue
    const [, project = '', , rest = ''] = match
    const loadFailure = /^(\S+) \[ .+ \]$/.exec(rest)
    const parts = loadFailure ? [loadFailure[1] ?? ''] : withoutTime(rest).split(' > ')
    const [file = '', ...named] = parts
    // A failure in a file's own hooks is written with an empty name after the file.
    const names = named.filter((name) => name !== '')
    const failure = { project, file: repositoryPath(file, project, roots), names }
    const key = keyOf(failure)
    if (!seen.has(key)) seen.set(key, failure)
  }
  return [...seen.values()]
}

interface JsonReport {
  testResults?: {
    name: string
    status?: string
    message?: string
    assertionResults?: { ancestorTitles?: string[]; title: string; status: string }[]
  }[]
}

/**
 * Every failure a vitest JSON report holds. `projectOf` names the project that runs a
 * repository-relative file.
 */
export function parseJson(
  report: JsonReport,
  root: string,
  projectOf: (file: string) => string | undefined,
): Failure[] {
  const failures: Failure[] = []
  for (const result of report.testResults ?? []) {
    const file = posix.relative(root, result.name.split('\\').join('/'))
    const project = projectOf(file) ?? 'logic'
    const failed = (result.assertionResults ?? []).filter((test) => test.status === 'failed')
    if (failed.length === 0 && result.status === 'failed') {
      failures.push({ project, file, names: [] })
      continue
    }
    for (const test of failed) {
      failures.push({ project, file, names: [...(test.ancestorTitles ?? []), test.title] })
    }
  }
  return failures
}

/** The project's Firefox or WebKit twin, for a run on another engine. */
export function onEngine(failure: Failure, engine: string | undefined): Failure {
  if (engine === undefined || engine === 'chromium' || failure.project === 'logic') return failure
  if (failure.project.endsWith(`-${engine}`)) return failure
  return { ...failure, project: `${failure.project}-${engine}` }
}

export const keyOf = (failure: Failure) =>
  `${failure.project}\u0000${failure.file}\u0000${failure.names.join(' > ')}`

/** Vitest's `-t` matches a test's names joined by spaces, as a regular expression. */
export function namePattern(names: string[]): string | undefined {
  if (names.length === 0) return undefined
  return `${names.join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`
}

/** The command that reruns one failure by itself. */
export function rerunArgs(failure: Failure): string[] {
  const pattern = namePattern(failure.names)
  return [
    'run',
    '--project',
    failure.project,
    failure.file,
    ...(pattern === undefined ? [] : ['-t', pattern]),
  ]
}
