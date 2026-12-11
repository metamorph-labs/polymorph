import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, matchesGlob, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * `pnpm which <path...> [--json]`: for a file of this repository, the Vitest project that runs
 * it, the gates that cover it, the command that runs its tests, and the generator that writes it
 * when it is generated.
 *
 * Every answer is read from the file that decides it, never from a table here:
 *
 * - the projects from `vitest.config.ts`, loaded as Vitest loads it, once as `pnpm test` runs it
 *   and once with `PM_BROWSER_MATRIX=1`, which adds each browser project's Firefox and WebKit
 *   twin, the projects `pnpm gate:engines` runs (`scripts/gate-engines.mjs`);
 * - the gates from the `gate` scripts in `package.json`: `pnpm test` in `gate` runs every
 *   default project, and a `vitest run --project` with paths, a `--package-path` or a Gradle
 *   `-p` in another gate names what that gate runs;
 * - the generator from the file's own header, which names the script that writes it; from the
 *   plugin's own list of files (`pluginFiles` in `packages/cli/src/plugin.ts`) for the files
 *   `pnpm agents` writes, which are JSON and Markdown with no header; and, for a file git
 *   ignores, from the comment above its pattern in `.gitignore`.
 *
 * A file no project runs is answered with the projects that run the tests of its package, and
 * the project a test beside it would join.
 */

export const ROOT = resolve(import.meta.dirname, '..')

const TEST_FILE = /\.test\.(ts|tsx)$/

/** The projects in `vitest.config.ts`, as `{ name, dir, include, exclude, browser }`. */
async function vitestProjects(matrix) {
  const { loadConfigFromFile } = await import('vite')
  const before = process.env.PM_BROWSER_MATRIX
  if (matrix) process.env.PM_BROWSER_MATRIX = '1'
  else delete process.env.PM_BROWSER_MATRIX
  try {
    const loaded = await loadConfigFromFile(
      { command: 'serve', mode: 'test' },
      resolve(ROOT, 'vitest.config.ts'),
      ROOT,
      'silent',
    )
    const { configDefaults } = await import('vitest/config')
    return (loaded?.config.test?.projects ?? []).map((project) => ({
      name: project.test.name,
      dir: project.test.dir ?? project.root ?? ROOT,
      include: project.test.include ?? [],
      exclude: project.test.exclude ?? configDefaults.exclude,
      browser: project.test.browser?.enabled === true,
    }))
  } finally {
    if (before === undefined) delete process.env.PM_BROWSER_MATRIX
    else process.env.PM_BROWSER_MATRIX = before
  }
}

/** Whether a project's include globs take `path` and its exclude globs leave it. */
function runs(project, path) {
  const local = relative(project.dir, resolve(ROOT, path)).split(sep).join('/')
  if (local.startsWith('../')) return false
  const matches = (glob) => matchesGlob(local, glob)
  return project.include.some(matches) && !project.exclude.some(matches)
}

/** The `&&`-joined commands of a `package.json` script, each as its words. */
function commandsOf(script) {
  return script.split('&&').map((command) => command.trim().split(/\s+/))
}

/**
 * Each gate in `package.json`, as what it runs: the default projects (`pnpm test`), the projects
 * and path filters of a `vitest run`, and the directories a Swift or Gradle build reads.
 */
function gatesOf(scripts) {
  return Object.entries(scripts)
    .filter(([name]) => name === 'gate' || name.startsWith('gate:'))
    .map(([name, script]) => {
      const gate = { name, wholeSuite: false, vitest: [], dirs: [], checks: [] }
      for (const words of commandsOf(script)) {
        if (words[0] === 'pnpm' && words[1] === 'test') gate.wholeSuite = true
        if (words[0] === 'pnpm' && words.includes('--check')) gate.checks.push(words[1])
        const at = words.indexOf('vitest')
        if (at !== -1 && words[at + 1] === 'run') {
          const project = words[words.indexOf('--project') + 1]
          const paths = words.slice(at + 2).filter((word, i, all) => {
            return !word.startsWith('-') && all[i - 1] !== '--project'
          })
          gate.vitest.push({ project, paths })
        }
        for (const flag of ['--package-path', '-p']) {
          const found = words.indexOf(flag)
          if (found !== -1 && words[found + 1] !== undefined) gate.dirs.push(words[found + 1])
        }
      }
      return gate
    })
}

/** `pnpm <script>` named in a file's opening lines as what writes it, or `null`. */
function headerGenerator(path, scripts) {
  const file = resolve(ROOT, path)
  if (!existsSync(file)) return null
  const head = readFileSync(file, 'utf8').split('\n').slice(0, 40).join('\n')
  const marker = /(generated|written|do not edit|never edit)/i
  for (const match of head.matchAll(/`pnpm ([a-z][\w:-]*)`/g)) {
    const before = head.slice(Math.max(0, (match.index ?? 0) - 160), match.index)
    if (marker.test(before) && scripts[match[1]] !== undefined) return `pnpm ${match[1]}`
  }
  return null
}

/** The files `pnpm agents` writes, from the plugin's own list, read once. */
let pluginPaths
async function pluginGenerator(path) {
  if (pluginPaths === undefined) {
    const { createJiti } = await import('jiti')
    const jiti = createJiti(import.meta.url)
    const { pluginFiles, PLUGIN_DIR, PLUGIN_ICONS } = await jiti.import(
      resolve(ROOT, 'packages/cli/src/plugin.ts'),
    )
    // The catalogue `pnpm registry` writes on every install, or the tree's when it is missing:
    // building it takes seconds, and the paths the plugin writes do not depend on its content.
    const written = resolve(ROOT, 'registry/registry.json')
    const registry = existsSync(written)
      ? JSON.parse(readFileSync(written, 'utf8'))
      : (await jiti.import(resolve(ROOT, 'packages/registry/src/build.ts'))).buildRegistry(ROOT)
    pluginPaths = new Set(pluginFiles(registry).map((file) => file.path))
    for (const icon of Object.values(PLUGIN_ICONS)) pluginPaths.add(`${PLUGIN_DIR}/${icon}`)
  }
  return pluginPaths.has(path) ? 'pnpm agents' : null
}

/** For a path git ignores, the `pnpm <script>` the comment above its `.gitignore` pattern names. */
function ignoredGenerator(path, scripts) {
  let line
  try {
    line = execFileSync('git', ['check-ignore', '-v', '--no-index', path], {
      cwd: ROOT,
      encoding: 'utf8',
    })
  } catch {
    return null
  }
  const [source, number] = line.split(':')
  if (source !== '.gitignore') return null
  const lines = readFileSync(resolve(ROOT, source), 'utf8').split('\n')
  const comment = []
  for (let at = Number(number) - 2; at >= 0 && (lines[at] ?? '').startsWith('#'); at -= 1) {
    comment.unshift(lines[at])
  }
  const named = /`pnpm ([a-z][\w:-]*)`/.exec(comment.join(' '))?.[1]
  return named !== undefined && scripts[named] !== undefined ? `pnpm ${named}` : null
}

/** The directory of the nearest `package.json` above `path`, or `null` at the repository root. */
function packageOf(path) {
  for (let dir = dirname(resolve(ROOT, path)); dir.startsWith(ROOT) && dir !== ROOT;) {
    if (existsSync(resolve(dir, 'package.json'))) return relative(ROOT, dir).split(sep).join('/')
    dir = dirname(dir)
  }
  return null
}

/** The test files git knows under `dir`. */
function testsUnder(dir) {
  return execFileSync('git', ['ls-files', '--', dir], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((file) => TEST_FILE.test(file))
}

/** A repository-relative, forward-slashed path, or an error for one outside the repository. */
export function repositoryPath(path, cwd = process.cwd()) {
  const absolute = isAbsolute(path) ? path : resolve(cwd, path)
  const local = relative(ROOT, absolute).split(sep).join('/')
  if (local === '' || local === '..' || local.startsWith('../') || isAbsolute(local)) {
    throw new Error(`${path} is not in ${ROOT}`)
  }
  return local
}

/**
 * What runs, covers and writes each path. Each answer is
 * `{ path, projects, beside, packageProjects, gates, command, generator }`.
 */
export async function which(paths) {
  const scripts = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts
  const defaults = await vitestProjects(false)
  const matrix = await vitestProjects(true)
  const gates = gatesOf(scripts)
  const twins = (name) => matrix.filter((project) => project.name.startsWith(`${name}-`))

  const answers = []
  for (const path of paths) {
    const projects = defaults.filter((project) => runs(project, path)).map((p) => p.name)
    const test = TEST_FILE.test(path)
    const base = path.replace(/\.(ts|tsx|js|mjs|vue|svelte|css)$/, '')
    const beside = test
      ? []
      : [
          ...new Set(
            ['.test.ts', '.test.tsx'].flatMap((ending) =>
              defaults.filter((project) => runs(project, `${base}${ending}`)).map((p) => p.name),
            ),
          ),
        ]
    const pkg = packageOf(path)
    const packageProjects = {}
    if (!test && pkg !== null) {
      for (const file of testsUnder(pkg)) {
        for (const project of defaults.filter((each) => runs(each, file))) {
          packageProjects[project.name] = (packageProjects[project.name] ?? 0) + 1
        }
      }
    }
    // What decides the gates: the projects that run the file, or else those that run its
    // package's tests and the one a test beside it would join.
    const reached = new Set(
      projects.length > 0 ? projects : [...beside, ...Object.keys(packageProjects)],
    )

    const generator =
      headerGenerator(path, scripts) ??
      (await pluginGenerator(path)) ??
      ignoredGenerator(path, scripts)

    const covering = []
    for (const gate of gates) {
      const reasons = []
      if (gate.wholeSuite && reached.size > 0)
        reasons.push(`pnpm test runs ${[...reached].join(', ')}`)
      for (const run of gate.vitest) {
        // Vitest runs a file whose path contains one of the filters.
        const filtered = run.paths.length === 0 || run.paths.some((filter) => path.includes(filter))
        if (!filtered) continue
        if (projects.includes(run.project)) reasons.push(`vitest runs it in ${run.project}`)
        else if (!test && reached.has(run.project)) {
          reasons.push(`vitest runs the tests beside it in ${run.project}`)
        }
      }
      for (const dir of gate.dirs) {
        if (path === dir || path.startsWith(`${dir}/`)) reasons.push(`it builds ${dir}`)
      }
      if (generator !== null && gate.checks.includes(generator.replace(/^pnpm /, ''))) {
        reasons.push(`${generator} --check holds it`)
      }
      if (gate.name === 'gate:engines') {
        const engines = [...reached].flatMap((name) => twins(name).map((twin) => twin.name))
        if (engines.length > 0) reasons.push(`it runs ${engines.join(', ')}`)
      }
      if (reasons.length > 0)
        covering.push({ gate: `pnpm ${gate.name}`, why: [...new Set(reasons)] })
    }

    // The narrowest run that holds the file's tests: the file, the directory a test beside it
    // would be in, or its package.
    const target = test ? path : beside.length > 0 ? dirname(path) : (pkg ?? dirname(path))
    const first = projects[0] ?? beside[0] ?? Object.keys(packageProjects)[0]
    const command = first === undefined ? null : `pnpm exec vitest run --project ${first} ${target}`
    answers.push({ path, projects, beside, packageProjects, gates: covering, command, generator })
  }
  return answers
}

/** An answer as the lines `pnpm which` prints. */
export function answerLines(answer) {
  const lines = [answer.path]
  if (answer.projects.length > 0) lines.push(`  project:   ${answer.projects.join(', ')}`)
  else {
    if (answer.beside.length > 0) {
      lines.push(`  project:   none; a test beside it would run in ${answer.beside.join(', ')}`)
    } else lines.push('  project:   none')
    const counted = Object.entries(answer.packageProjects)
    if (counted.length > 0) {
      const list = counted.map(([name, count]) => `${name} (${count})`).join(', ')
      lines.push(`  package:   its package's tests run in ${list}`)
    }
  }
  if (answer.command !== null) lines.push(`  run:       ${answer.command}`)
  if (answer.gates.length === 0) lines.push('  gates:     none by its path')
  for (const [at, { gate, why }] of answer.gates.entries()) {
    lines.push(`  ${at === 0 ? 'gates:    ' : '          '} ${gate} — ${why.join('; ')}`)
  }
  lines.push(
    `  generated: ${answer.generator === null ? 'no; edit it by hand' : `by ${answer.generator}`}`,
  )
  return lines
}

async function main(argv) {
  const json = argv.includes('--json')
  const paths = argv.filter((arg) => arg !== '--json')
  if (paths.length === 0 || paths.includes('--help')) {
    console.log(
      'usage: pnpm which <path...> [--json]\n\n' +
        'Prints the Vitest project that runs each file, the gates that cover it, the command\n' +
        'that runs its tests and the generator that writes it, read from vitest.config.ts,\n' +
        "package.json's gate scripts and the file's own header.",
    )
    return paths.length === 0 ? 2 : 0
  }
  let local
  try {
    local = paths.map((path) => repositoryPath(path))
  } catch (error) {
    console.error(`which: ${error.message}`)
    return 2
  }
  const answers = await which(local)
  if (json) console.log(JSON.stringify(answers, null, 2))
  else console.log(answers.map((answer) => answerLines(answer).join('\n')).join('\n\n'))
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main(process.argv.slice(2))
}
