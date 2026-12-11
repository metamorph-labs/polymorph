#!/usr/bin/env node
/**
 * `pnpm release:push` pushes `main` and the release tag, and only once the
 * registry the public files name holds every package of the release.
 *
 * The plugin (`plugins/polymorph/`), its two marketplaces and
 * `packages/tools/server.json` name the release's exact version, and their
 * public copies are the ones on `main` on GitHub. Pushing `main` before
 * npmjs.com holds that version publishes a plugin whose server cannot start
 * and whose every command fails. GitHub Actions is off for this repository, so
 * pushing the tag uploads nothing: the owner uploads to npmjs.com by hand
 * (`node scripts/publish-packages.mjs --to npmjs --tagged`), and this script is
 * the step after it, which makes that order hold.
 *
 * It reads the version and the registry from `server.json`, and holds the
 * plugin's two server entries and every published package's `package.json` to
 * that version. It then asks the registry for each package `PUBLISHED_NAMES`
 * lists, the tools included (`npm view <name>@<version> version`). One that is
 * missing, or a registry that does not answer, refuses the push and says why.
 * Otherwise it checks that the tag `v<version>` exists here and is on `main`,
 * and pushes both by name: `git push origin main v<version>`.
 *
 *   node scripts/release-push.mjs           # ask, then push main and the tag
 *   node scripts/release-push.mjs --check   # ask, and push nothing
 *
 * `releasePush` takes the registry call and the git call as arguments, so its
 * test runs without the network or a remote (`packages/tools/release-push.test.ts`).
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL, URL } from 'node:url'

const SERVER = 'packages/tools/server.json'
/** The plugin's server entries, Claude Code's and the portable one, each pinning the release. */
const PINS = ['plugins/polymorph/.mcp.json', 'plugins/polymorph/mcp.json']

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

/** The version each workspace package's `package.json` holds, by its name. */
function workspaceVersions(root) {
  const versions = new Map()
  for (const entry of readdirSync(resolve(root, 'packages'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    try {
      const manifest = readJson(resolve(root, 'packages', entry.name, 'package.json'))
      versions.set(manifest.name, manifest.version)
    } catch {
      // A directory with no package.json is not a package.
    }
  }
  return versions
}

/**
 * The release the public files name, and the registry they run it from, or the
 * reason they do not agree on one.
 */
export function namedRelease(root, names) {
  let server
  try {
    server = readJson(resolve(root, SERVER))
  } catch {
    return { fault: `${SERVER} cannot be read` }
  }
  const npm = (server.packages ?? []).find((entry) => entry.registryType === 'npm')
  const version = server.version
  if (typeof version !== 'string' || npm === undefined || npm.version !== version)
    return { fault: `${SERVER} names no one npm release` }
  const registry = String(npm.registryBaseUrl ?? '').replace(/\/+$/, '')
  if (!/^https:\/\//.test(registry)) return { fault: `${SERVER} names no registry` }

  const pin = `${npm.identifier}@${version}`
  for (const path of PINS) {
    let text = ''
    try {
      text = readFileSync(resolve(root, path), 'utf8')
    } catch {
      return { fault: `${path} cannot be read` }
    }
    if (!text.includes(`"${pin}"`))
      return { fault: `${path} does not run ${pin}: run \`pnpm agents\` and commit it` }
  }

  const versions = workspaceVersions(root)
  const unlike = Object.keys(names).filter((name) => versions.get(name) !== version)
  if (unlike.length > 0)
    return {
      fault:
        `${SERVER} names ${version}, and ${unlike.map((name) => `${name} is ${versions.get(name) ?? 'absent'}`).join(', ')}` +
        ': run `pnpm agents` after `pnpm version-packages`',
    }
  return { version, registry, packages: Object.values(names) }
}

/**
 * Asks `registry` whether it holds `name` at `version`: `'present'` or
 * `'absent'`. Throws when the registry does not answer, with what npm said.
 *
 * A user's `.npmrc` can send the scope to another registry, which `--registry`
 * does not override, so the scope's registry is named too.
 */
export function askNpm(name, version, registry) {
  const scope = name.startsWith('@') ? name.split('/')[0] : null
  const result = spawnSync(
    'npm',
    [
      'view',
      `${name}@${version}`,
      'version',
      '--registry',
      registry,
      ...(scope === null ? [] : [`--${scope}:registry=${registry}`]),
    ],
    { encoding: 'utf8' },
  )
  if (result.error) throw new Error(result.error.message)
  if (result.status === 0) return result.stdout.trim() === version ? 'present' : 'absent'
  if (/\bE404\b|404 Not Found/.test(result.stderr)) return 'absent'
  const said = result.stderr.split('\n').find((line) => /^npm (ERR!|error)/.test(line))
  throw new Error(said?.trim() ?? `npm exited ${result.status}`)
}

/** Runs git in `root`, with its exit code and output. */
export function runGit(root) {
  return (args) => {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' })
    return {
      code: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? result.error?.message ?? '',
    }
  }
}

/**
 * The whole step: read the release, ask the registry, and push unless `check`.
 * Returns the exit code. `names` is `PUBLISHED_NAMES`; `ask` answers as
 * `askNpm` does; `git` runs git as `runGit` does; `out` prints a line.
 */
export async function releasePush({ root, names, check = false, ask, git, out }) {
  const release = namedRelease(root, names)
  if (release.fault !== undefined) {
    out(`release:push: ${release.fault} — pushing nothing`)
    return 1
  }
  const { version, registry, packages } = release
  const host = new URL(registry).host

  const missing = []
  for (const name of packages) {
    let answer
    try {
      answer = await ask(name, version, registry)
    } catch (error) {
      out(
        `release:push: ${host} did not answer for ${name}@${version} (${error.message}) — ` +
          'pushing nothing. Run it again when the registry can be reached.',
      )
      return 1
    }
    if (answer !== 'present') missing.push(`${name}@${version}`)
  }
  if (missing.length > 0) {
    out(`release:push: ${host} does not hold ${missing.join(', ')} — pushing nothing.`)
    out(
      `  Upload ${version} first, from a clean worktree at v${version}: ` +
        '`node scripts/publish-packages.mjs --to npmjs --tagged`.',
    )
    return 1
  }
  out(`release:push: ${host} holds all ${packages.length} packages at ${version}`)
  if (check) return 0

  const tag = `v${version}`
  if (git(['rev-parse', '--verify', '--quiet', `${tag}^{commit}`]).code !== 0) {
    out(`release:push: there is no tag ${tag} here — publish the release first; pushing nothing`)
    return 1
  }
  if (git(['merge-base', '--is-ancestor', `${tag}^{commit}`, 'main']).code !== 0) {
    out(`release:push: ${tag} is not on main — merge it into main first; pushing nothing`)
    return 1
  }
  // The release was read from the files checked out here, and `main` is what is pushed: a `main`
  // that names another release in them would publish a plugin for a release no registry holds.
  if (git(['diff', '--quiet', 'main', 'HEAD', '--', SERVER, ...PINS]).code !== 0) {
    out(
      `release:push: main names another release than this checkout's ${version} — ` +
        'run this from main; pushing nothing',
    )
    return 1
  }
  // Both refs or neither, so a refused `main` leaves no tag behind.
  const pushed = git(['push', '--atomic', 'origin', 'main', tag])
  if (pushed.code !== 0) {
    out(`release:push: git push failed:\n${pushed.stderr.trim()}`)
    return pushed.code
  }
  out(`release:push: pushed main and ${tag}`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2)
  // A mistyped `--check` must not push.
  const unknown = args.filter((arg) => arg !== '--check')
  if (unknown.length > 0) {
    console.error(
      `release:push: it takes no argument "${unknown[0]}" — usage: release-push.mjs [--check]`,
    )
    process.exit(2)
  }
  const ROOT = resolve(fileURLToPath(import.meta.url), '../..')
  const { createJiti } = await import('jiti')
  const { PUBLISHED_NAMES } = await createJiti(import.meta.url).import(
    resolve(ROOT, 'packages/registry/src/install.ts'),
  )
  process.exitCode = await releasePush({
    root: ROOT,
    names: PUBLISHED_NAMES,
    check: args.includes('--check'),
    ask: askNpm,
    git: runGit(ROOT),
    out: (line) => console.log(line),
  })
}
