import { execFile, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

import { buildRegistry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { run } from './src/cli'
import { SWIFT_PACKAGE_URL } from './src/init-native'

/**
 * The iOS app `polymorph init --platform ios` writes, renamed, built, where
 * the Mac has Xcode. Elsewhere each check is skipped and its title says why.
 * `src/init-native.test.ts` holds what init writes to the starter as text;
 * this proves Swift and Xcode take the renamed package and project.
 *
 * The app names Polymorph by URL at this checkout's release, and the
 * checkout's starter may use what that release does not have yet. So the
 * dependency line is put back to this checkout by its path, as the starter in
 * the repository has it, and everything else is built as init wrote it:
 *
 * - `swift build`: the app's library under its new name, with the red rules'
 *   plugin applied, and its test target's manifest.
 * - `xcodebuild -list`: Xcode reads the renamed project, and finds the app
 *   target, the UI test target and the scheme under the app's name.
 *
 * The Swift build keeps its directory between runs, keyed by this checkout,
 * so Polymorph's own modules build once; the app's are written anew each run.
 * `pnpm gate:ios` runs this file.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const NAME = 'Zephyr'
const succeeds = (command: string, args: string[]) =>
  spawnSync(command, args, { stdio: 'ignore' }).status === 0
const hasSwift = succeeds('xcrun', ['--find', 'swift'])
const hasXcodebuild = succeeds('xcrun', ['--find', 'xcodebuild'])
const title = (text: string, available: boolean, tool: string) =>
  available ? text : `${text} (skipped: no \`${tool}\` here)`
const TIMEOUT = 15 * 60_000

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-starter-ios-'))
const app = resolve(scratch, 'zephyr')
/** SwiftPM's build directory, kept between runs of this checkout. */
const BUILD = resolve(
  tmpdir(),
  `polymorph-starter-ios-${createHash('sha256').update(ROOT).digest('hex').slice(0, 12)}`,
)

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
})

/** Runs a program; the output when it fails, or '' when it succeeds. */
async function quiet(command: string, args: string[]): Promise<string> {
  const result = await promisify(execFile)(command, args, {
    timeout: TIMEOUT,
    maxBuffer: 64 * 1024 * 1024,
  }).catch((error: { stdout?: string; stderr?: string; message: string }) => error)
  return 'message' in result
    ? `${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.message}`
    : ''
}

describe('the iOS app init writes', () => {
  let version = ''

  beforeAll(() => {
    const registry = buildRegistry(ROOT)
    version = registry.version
    const lines: string[] = []
    const { code } = run(
      { root: scratch, source: ROOT, registry, out: (line) => lines.push(line) },
      ['init', 'zephyr', '--platform', 'ios', '--name', NAME, '--id', 'org.sample.gale'],
    )
    expect(code, lines.join('\n')).toBe(0)
    const manifest = resolve(app, 'Package.swift')
    const release = `.package(url: "${SWIFT_PACKAGE_URL}", from: "${version}"),`
    const written = readFileSync(manifest, 'utf8')
    expect(written).toContain(release)
    writeFileSync(
      manifest,
      written.replace(release, `.package(name: "polymorph", path: ${JSON.stringify(ROOT)}),`),
    )
  })

  it.skipIf(!hasSwift)(
    title('builds its renamed package with swift build', hasSwift, 'xcrun swift'),
    async () => {
      expect(
        await quiet('xcrun', ['swift', 'build', '--package-path', app, '--scratch-path', BUILD]),
      ).toBe('')
    },
    TIMEOUT,
  )

  it.skipIf(!hasXcodebuild)(
    title(
      'has a project Xcode reads, with the targets and scheme of its name',
      hasXcodebuild,
      'xcodebuild',
    ),
    async () => {
      const result = await promisify(execFile)(
        'xcrun',
        ['xcodebuild', '-list', '-json', '-project', resolve(app, `${NAME}.xcodeproj`)],
        { timeout: TIMEOUT, maxBuffer: 64 * 1024 * 1024 },
      )
      // Xcode may print notes before the JSON.
      const listing = JSON.parse(result.stdout.slice(result.stdout.indexOf('{'))) as {
        project: { name: string; targets: string[]; schemes: string[] }
      }
      expect(listing.project.name).toBe(NAME)
      expect(listing.project.targets).toEqual([NAME, `${NAME}UITests`])
      expect(listing.project.schemes).toContain(NAME)
    },
    TIMEOUT,
  )
})
