import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

/**
 * What a test file loads into its own process, read from the source: the modules it imports,
 * re-exports or imports by a literal `import()`, and theirs, through relative paths and the
 * workspace packages' `exports`. A package outside the workspace ends the walk. The laws over
 * `unmeasured.ts` read it to tell a file that runs a measured package's code from one that does not.
 */

const SPECIFIERS =
  /(?:^|[\n;])\s*(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|(?:^|[\n;])\s*import\s*['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/g

const EXTENSIONS = [
  '',
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.mjs',
  '/index.ts',
  '/index.tsx',
  '/index.js',
]

/** A workspace package: its name and its directory, repository-relative. */
export interface WorkspaceEntry {
  name: string
  dir: string
}

function fileAt(base: string): string | null {
  for (const extension of EXTENSIONS) {
    const path = base + extension
    if (existsSync(path) && statSync(path).isFile()) return path
  }
  // A TypeScript module imported by its compiled name: `./x.js` is `./x.ts`.
  if (/\.m?js$/.test(base)) return fileAt(base.replace(/\.m?js$/, ''))
  return null
}

type Exports = string | { [key: string]: Exports } | null | undefined

/** The file an `exports` entry names: a path, or the first condition that names one. */
function exportTarget(entry: Exports): string | null {
  if (typeof entry === 'string') return entry
  if (entry === null || entry === undefined) return null
  for (const condition of ['import', 'default', 'types', 'node']) {
    const target = exportTarget(entry[condition])
    if (target !== null) return target
  }
  return null
}

function packageFile(root: string, entry: WorkspaceEntry, subpath: string): string | null {
  const manifest = JSON.parse(readFileSync(join(root, entry.dir, 'package.json'), 'utf8')) as {
    exports?: Exports
    main?: string
  }
  const key = `.${subpath}`
  const exported = manifest.exports
  let target: string | null = null
  if (typeof exported === 'string') target = key === '.' ? exported : null
  else if (exported !== null && exported !== undefined) {
    target = exportTarget(exported[key])
    if (target === null) {
      for (const [pattern, value] of Object.entries(exported)) {
        if (!pattern.endsWith('*') || !key.startsWith(pattern.slice(0, -1))) continue
        target = exportTarget(value)?.replace('*', key.slice(pattern.length - 1)) ?? null
        break
      }
    }
  } else if (key === '.') target = manifest.main ?? 'index.js'
  return target === null ? null : fileAt(join(root, entry.dir, target))
}

/** Every repository file `file` loads, itself included, repository-relative and sorted. */
export function importClosure(
  root: string,
  file: string,
  packages: readonly WorkspaceEntry[],
): string[] {
  const byName = new Map(packages.map((entry) => [entry.name, entry]))
  const seen = new Set<string>()
  const stack = [resolve(root, file)]
  while (stack.length > 0) {
    const path = stack.pop() as string
    if (seen.has(path)) continue
    seen.add(path)
    if (!/\.(ts|tsx|mts|js|mjs)$/.test(path) || path.includes('/node_modules/')) continue
    for (const match of readFileSync(path, 'utf8').matchAll(SPECIFIERS)) {
      const specifier = (match[1] ?? match[2] ?? match[3] ?? '').replace(/\?.*$/, '')
      let target: string | null = null
      if (specifier.startsWith('.')) target = fileAt(resolve(dirname(path), specifier))
      else {
        const named = /^(@[^/]+\/[^/]+|[^@/][^/]*)(\/.*)?$/.exec(specifier)
        const entry = named === null ? undefined : byName.get(named[1] as string)
        if (entry !== undefined) target = packageFile(root, entry, named?.[2] ?? '')
      }
      if (target !== null) stack.push(target)
    }
  }
  return [...seen].map((path) => relative(root, path)).sort()
}

/** Whether a module's source starts a child process: it imports `node:child_process`. */
export function startsChildProcess(source: string): boolean {
  return /\bfrom\s*['"](node:)?child_process['"]|require\(\s*['"](node:)?child_process['"]\s*\)/.test(
    source,
  )
}

/** The directories `packages/{a,b}/src/**` names: `packages/a/src/`, `packages/b/src/`. */
export function coveredDirectories(include: readonly string[]): string[] {
  return include.flatMap((pattern) => {
    const fixed = pattern.replace(/\*\*.*$/, '')
    const braces = /^(.*)\{([^}]+)\}(.*)$/.exec(fixed)
    if (braces === null) return [fixed]
    return (braces[2] as string).split(',').map((each) => `${braces[1]}${each}${braces[3]}`)
  })
}
