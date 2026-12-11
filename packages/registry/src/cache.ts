import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, join, relative, resolve } from 'node:path'

import { buildRegistry, type Registry } from './build'

/**
 * `loadRegistry`: the registry `buildRegistry` builds, kept on disk between processes.
 *
 * A build takes seconds, and the tests, `pnpm registry`, the apps' builds, the layout scan and
 * the checkout's bins each ask for it. The first to ask builds it and records every file the build
 * read, every path it probed and every directory it listed, with what each held. The next one
 * checks that record against the tree and reads the registry the build wrote, or builds again
 * when anything differs. The record is every file the build reads, so a registry from the cache is
 * the one a build of the tree would give; `registry.test.ts` holds the two to the same bytes.
 *
 * What the record cannot see is the code that runs the build, which is loaded before it runs. The
 * key holds that apart: every file the build's modules import within the repository and every
 * source file of the packages they come from (`codeFiles`), the lockfile, which fixes every
 * package outside it, and the Node version, whose collation the build's sorts use.
 *
 * The cache lives in `node_modules/.cache/polymorph-registry/` of the root it was built from. A
 * root with no `node_modules` gets a build each time. One process builds while the others wait on
 * a lock, so a test run or two app builds side by side build once. Within a process the registry
 * is read from disk once, and each call returns a copy of its own.
 */

/** The shape of the record on disk; a record of another shape is built again. */
const FORMAT = 1

const CACHE_DIR = 'node_modules/.cache/polymorph-registry'

/** How long a process waits on another's build before it builds without the cache. */
const LOCK_WAIT_MS = 10 * 60 * 1000
const LOCK_POLL_MS = 100

/* -------------------------------------------------------------------------- */
/* What a build reads                                                         */
/* -------------------------------------------------------------------------- */

/** What a computation read: each file's hash, each probed path's kind, each listing's hash. */
export interface Inputs {
  /** A file's sha-256, or `null` when the read failed. */
  files: Record<string, string | null>
  /** `file`, `directory`, `other` or `missing`. */
  kinds: Record<string, string>
  /** A listing's sha-256, with the options it was read with, or `null` when the read failed. */
  listings: Record<string, { options: string; hash: string | null }>
  /** Where a path resolves, or `null` when it does not. */
  real: Record<string, string | null>
}

const sha = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex')

/**
 * `node:fs` as it is before `recordInputs` wraps it. Everything here reads through these, so a
 * record is never of its own reads.
 */
const disk = {
  readFileSync: fs.readFileSync,
  readdirSync: fs.readdirSync,
  statSync: fs.statSync,
  realpathSync: fs.realpathSync,
  existsSync: fs.existsSync,
  mkdirSync: fs.mkdirSync,
  writeFileSync: fs.writeFileSync,
  renameSync: fs.renameSync,
  rmSync: fs.rmSync,
}

type Path = string | Buffer | URL | number

/** An absolute path, or `null` for a descriptor, which no record can name. */
function pathOf(path: Path): string | null {
  if (typeof path === 'number') return null
  if (path instanceof URL) return resolve(decodeURIComponent(path.pathname))
  return resolve(path.toString())
}

function kindOf(path: string): string {
  const stat = disk.statSync(path, { throwIfNoEntry: false })
  if (stat === undefined) return 'missing'
  return stat.isFile() ? 'file' : stat.isDirectory() ? 'directory' : 'other'
}

function listingOf(path: string, options: string): string | null {
  const parsed = JSON.parse(options) as { recursive?: boolean; withFileTypes?: boolean }
  try {
    const entries = disk.readdirSync(path, {
      recursive: parsed.recursive === true,
      withFileTypes: true,
    })
    return sha(
      entries
        .map((entry) => {
          const name = join(entry.parentPath, entry.name).slice(path.length)
          const type = entry.isDirectory()
            ? 'd'
            : entry.isFile()
              ? 'f'
              : entry.isSymbolicLink()
                ? 'l'
                : 'o'
          return `${type} ${name}`
        })
        .sort()
        .join('\n'),
    )
  } catch {
    return null
  }
}

function realOf(path: string): string | null {
  try {
    return disk.realpathSync.native(path)
  } catch {
    return null
  }
}

/**
 * Whether where `path` resolves is part of the record. A path below `node_modules` passes through
 * a link the package manager made, and TypeScript resolves it with a `realpathSync` it took when it
 * loaded, which no wrapper reaches. So the record keeps where each such path resolves itself.
 */
const linked = (path: string) => path.includes('/node_modules/') || path.endsWith('/node_modules')

const PROBES = ['existsSync', 'statSync', 'lstatSync', 'accessSync'] as const

/**
 * Runs `run` and records what it read through `node:fs`: each file it read, each path it
 * probed, each directory it listed and each path it resolved. `run` must be synchronous, so
 * nothing else runs while the record is open. `complete` is false when it read by a descriptor.
 */
export function recordInputs<T>(run: () => T): { value: T; inputs: Inputs; complete: boolean } {
  const inputs: Inputs = { files: {}, kinds: {}, listings: {}, real: {} }
  let complete = true
  const target = fs as unknown as Record<string, unknown>
  const originals = new Map<string, unknown>()
  const replace = (name: string, wrapped: unknown) => {
    originals.set(name, target[name])
    target[name] = wrapped
  }

  const resolves = (at: string) => {
    if (linked(at) && !(at in inputs.real)) inputs.real[at] = realOf(at)
  }

  const readFile = fs.readFileSync
  replace('readFileSync', (path: Path, options?: unknown) => {
    const at = pathOf(path)
    if (at === null) complete = false
    else resolves(at)
    try {
      const result = (readFile as (path: Path, options?: unknown) => string | Buffer)(path, options)
      if (at !== null && !(at in inputs.files)) {
        const encoding =
          typeof options === 'string'
            ? options
            : ((options as { encoding?: BufferEncoding } | undefined)?.encoding ?? 'utf8')
        inputs.files[at] = sha(
          typeof result === 'string' ? Buffer.from(result, encoding as BufferEncoding) : result,
        )
      }
      return result
    } catch (error) {
      if (at !== null && !(at in inputs.files)) inputs.files[at] = null
      throw error
    }
  })
  for (const name of PROBES) {
    const original = target[name] as (...args: unknown[]) => unknown
    replace(name, (path: Path, ...rest: unknown[]) => {
      const at = pathOf(path)
      if (at === null) complete = false
      else {
        resolves(at)
        if (!(at in inputs.kinds)) inputs.kinds[at] = kindOf(at)
      }
      return original(path, ...rest)
    })
  }
  const readdir = fs.readdirSync as (...args: unknown[]) => unknown
  replace('readdirSync', (path: Path, options?: unknown) => {
    const at = pathOf(path)
    if (at === null) complete = false
    else if (!(at in inputs.listings)) {
      resolves(at)
      const { recursive } = (typeof options === 'object' && options !== null ? options : {}) as {
        recursive?: boolean
      }
      const shape = JSON.stringify({ recursive: recursive === true })
      inputs.listings[at] = { options: shape, hash: listingOf(at, shape) }
    }
    return readdir(path, options)
  })
  const realpath = fs.realpathSync
  const recordReal = (path: Path) => {
    const at = pathOf(path)
    if (at === null) complete = false
    else if (!(at in inputs.real)) inputs.real[at] = realOf(at)
  }
  const wrappedReal = Object.assign(
    (path: Path, options?: unknown) => {
      recordReal(path)
      return (realpath as (path: Path, options?: unknown) => string)(path, options)
    },
    {
      native: (path: Path, options?: unknown) => {
        recordReal(path)
        return (realpath.native as (path: Path, options?: unknown) => string)(path, options)
      },
    },
  )
  replace('realpathSync', wrappedReal)

  syncBuiltinESMExports()
  try {
    const value = run()
    return { value, inputs, complete }
  } finally {
    for (const [name, original] of originals) target[name] = original
    syncBuiltinESMExports()
  }
}

/** Whether every input still holds what the record says. Stops at the first that does not. */
export function inputsHold(inputs: Inputs): boolean {
  for (const [path, kind] of Object.entries(inputs.kinds)) {
    if (kindOf(path) !== kind) return false
  }
  for (const [path, real] of Object.entries(inputs.real)) {
    if (realOf(path) !== real) return false
  }
  for (const [path, { options, hash }] of Object.entries(inputs.listings)) {
    if (listingOf(path, options) !== hash) return false
  }
  for (const [path, hash] of Object.entries(inputs.files)) {
    let now: string | null
    try {
      now = sha(disk.readFileSync(path))
    } catch {
      now = null
    }
    if (now !== hash) return false
  }
  return true
}

/* -------------------------------------------------------------------------- */
/* The code that runs the build                                               */
/* -------------------------------------------------------------------------- */

const SPECIFIERS =
  /(?:^|[\n;])\s*(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|\b(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)|(?:^|[\n;])\s*import\s*['"]([^'"]+)['"]/g

const EXTENSIONS = ['', '.ts', '.tsx', '.js', '.mjs', '/index.ts', '/index.js']

function moduleFile(base: string): string | null {
  for (const extension of EXTENSIONS) {
    const path = base + extension
    if (disk.statSync(path, { throwIfNoEntry: false })?.isFile() === true) return path
  }
  return null
}

/** The file a workspace package's specifier names, read from the package's `exports`. */
function workspaceFile(root: string, specifier: string): string | null {
  const match = /^@polymorph\/([^/]+)(\/.*)?$/.exec(specifier)
  if (match === null) return null
  const dir = join(root, 'packages', match[1] as string)
  const manifestPath = join(dir, 'package.json')
  if (!disk.existsSync(manifestPath)) return null
  const manifest = JSON.parse(disk.readFileSync(manifestPath, 'utf8')) as {
    exports?: Record<string, string | Record<string, string>>
  }
  const entry = manifest.exports?.[`.${match[2] ?? ''}`]
  const target = typeof entry === 'string' ? entry : (entry?.import ?? entry?.default)
  return target === undefined ? null : moduleFile(join(dir, target))
}

/** Every file below `dir/src` but its tests, which a build never loads. */
function sourcesOf(dir: string): string[] {
  const src = join(dir, 'src')
  if (disk.statSync(src, { throwIfNoEntry: false })?.isDirectory() !== true) return []
  return disk
    .readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !/\.test\.[a-z]+$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

/**
 * Every file of the repository the modules of `entry` import, `entry` included, through relative
 * paths, `require` and the `@polymorph/` packages' `exports`. With them, every file in the `src`
 * of each package the walk enters, tests aside, so a module reached by an import the walk does
 * not read is held all the same, and each of those packages' `package.json`. A package from
 * outside the repository ends the walk; the lockfile stands for it.
 */
export function codeFiles(root: string, entry: string): string[] {
  const packages = new Set<string>()
  const enter = (file: string) => {
    const match = /^packages\/([^/]+)\//.exec(relative(root, file))
    if (match !== null) packages.add(join(root, 'packages', match[1] as string))
  }
  const seen = new Set<string>()
  const stack = [resolve(root, entry)]
  while (stack.length > 0) {
    const file = stack.pop() as string
    if (seen.has(file)) continue
    seen.add(file)
    enter(file)
    if (!/\.(ts|tsx|js|mjs)$/.test(file)) continue
    for (const match of disk.readFileSync(file, 'utf8').matchAll(SPECIFIERS)) {
      const specifier = match[1] ?? match[2] ?? match[3] ?? ''
      const target = specifier.startsWith('.')
        ? moduleFile(resolve(dirname(file), specifier))
        : workspaceFile(root, specifier)
      if (target !== null) stack.push(target)
    }
  }
  for (const dir of packages) {
    seen.add(join(dir, 'package.json'))
    for (const file of sourcesOf(dir)) seen.add(file)
  }
  return [...seen].sort()
}

/** The key of a record: its format, the Node version, the lockfile and the build's code. */
export function codeKey(root: string, entry: string): string {
  const hash = createHash('sha256').update(`format ${FORMAT}\nnode ${process.version}\n`)
  for (const file of [join(root, 'pnpm-lock.yaml'), ...codeFiles(root, entry)]) {
    hash.update(`${file}\n`)
    hash.update(disk.existsSync(file) ? disk.readFileSync(file) : 'missing')
    hash.update('\n')
  }
  return hash.digest('hex')
}

/* -------------------------------------------------------------------------- */
/* The record on disk                                                         */
/* -------------------------------------------------------------------------- */

interface Record_<T> {
  key: string
  inputs: Inputs
  value: T
}

const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** Takes the lock at `dir/lock`, waiting on a live holder; `false` when the wait ran out. */
function lock(dir: string): boolean {
  const at = join(dir, 'lock')
  const until = Date.now() + LOCK_WAIT_MS
  while (Date.now() < until) {
    try {
      disk.mkdirSync(at)
      disk.writeFileSync(join(at, 'owner'), String(process.pid))
      return true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') return false
    }
    let owner = Number.NaN
    try {
      owner = Number(disk.readFileSync(join(at, 'owner'), 'utf8'))
    } catch {
      // A lock with no owner yet is being taken: wait for its owner, unless it is old.
      const stat = disk.statSync(at, { throwIfNoEntry: false })
      if (stat !== undefined && Date.now() - stat.mtimeMs > 10_000) owner = -1
    }
    if (owner === -1 || (Number.isInteger(owner) && owner > 0 && !alive(owner))) {
      disk.rmSync(at, { recursive: true, force: true })
      continue
    }
    sleep(LOCK_POLL_MS)
  }
  return false
}

function unlock(dir: string): void {
  disk.rmSync(join(dir, 'lock'), { recursive: true, force: true })
}

function readRecord<T>(file: string, key: string): T | undefined {
  let record: Record_<T>
  try {
    record = JSON.parse(disk.readFileSync(file, 'utf8')) as Record_<T>
  } catch {
    return undefined
  }
  if (record.key !== key || !inputsHold(record.inputs)) return undefined
  return record.value
}

function writeRecord<T>(file: string, record: Record_<T>): void {
  const temporary = `${file}.${process.pid}.tmp`
  disk.writeFileSync(temporary, JSON.stringify(record))
  disk.renameSync(temporary, file)
}

/**
 * The value `build` gives, from the record in `dir` when its key matches and its inputs hold,
 * or built, recorded and written there. One process builds at a time; the others wait and read.
 * `witnesses` are files the build is known to read or directories it lists: a record that lacks
 * one was made where those reads could not be seen, and it is not written.
 */
export function cached<T>(
  dir: string,
  key: string,
  build: () => T,
  witnesses: readonly string[] = [],
): T {
  const file = join(dir, 'record.json')
  const found = readRecord<T>(file, key)
  if (found !== undefined) return found
  try {
    disk.mkdirSync(dir, { recursive: true })
  } catch {
    return build()
  }
  if (!lock(dir)) return build()
  try {
    // Another process may have written it while this one waited.
    const written = readRecord<T>(file, key)
    if (written !== undefined) return written
    const { value, inputs, complete } = recordInputs(build)
    const seen = witnesses.every(
      (witness) =>
        typeof inputs.files[resolve(witness)] === 'string' ||
        inputs.listings[resolve(witness)] !== undefined,
    )
    if (complete && seen) writeRecord(file, { key, inputs, value })
    return value
  } finally {
    unlock(dir)
  }
}

/* -------------------------------------------------------------------------- */
/* The registry                                                               */
/* -------------------------------------------------------------------------- */

const loaded = new Map<string, string>()

/**
 * Files every build reads, one through each way a build reads: TypeScript's program, the
 * registry's own reads and the theme's.
 */
const WITNESSES = [
  'packages/react-ui/src/index.ts',
  'design/platforms/web.json',
  'docs/rules.md',
  'design/systems',
]

/**
 * The registry of the tree at `root`, as `buildRegistry(root)` builds it: from the cache when
 * nothing it was built from has changed, built and cached otherwise. Each call returns a copy of
 * its own, so a caller may change it. A process reads the cache once per root, so a process that
 * changes the tree between two calls calls `buildRegistry`.
 */
export function loadRegistry(root: string): Registry {
  const at = resolve(root)
  let text = loaded.get(at)
  if (text === undefined) {
    const build = () => buildRegistry(at)
    const registry = disk.existsSync(join(at, 'node_modules'))
      ? cached(
          join(at, CACHE_DIR),
          codeKey(at, 'packages/registry/src/build.ts'),
          build,
          WITNESSES.map((file) => join(at, file)),
        )
      : build()
    text = JSON.stringify(registry)
    loaded.set(at, text)
  }
  return JSON.parse(text) as Registry
}
