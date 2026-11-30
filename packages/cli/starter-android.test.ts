import { execFile, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

import { buildRegistry } from '@polymorph/registry'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { run } from './src/cli'

/**
 * The Android app `polymorph init --platform android` writes, renamed,
 * compiled with its own Gradle wrapper, where that run needs no network and
 * can start. Elsewhere the check is skipped and its title says why.
 * `src/init-native.test.ts` holds what init writes to the starter as text;
 * this proves Gradle and Kotlin take the renamed build, package and sources.
 *
 * The app names Polymorph by its JitPack coordinates at this checkout's
 * release, and the checkout's starter may use what that release does not have
 * yet. So the test adds what the starter in the repository has, the library
 * build of this checkout in place of the published modules, and compiles
 * everything else as init wrote it: `:app:compileDebugUnitTestKotlin`, the
 * app's code and its two tests, in the renamed package, against the members.
 *
 * It runs where the wrapper's Gradle is downloaded (or `PM_GRADLE=1` allows
 * the download), the JDK is 17 or later, and an Android SDK is named by
 * `ANDROID_HOME`, `ANDROID_SDK_ROOT` or `platforms/android/local.properties`,
 * as `packages/spec/src/emit-kotlin.test.ts` and `scripts/android-audit.mjs`
 * decide. `pnpm gate:android` runs this file.
 */

const ROOT = resolve(import.meta.dirname, '../..')
const LIBRARY = resolve(ROOT, 'platforms/android')
const TIMEOUT = 20 * 60_000

/** The major version of the JDK the wrapper runs, `JAVA_HOME`'s or the one on `PATH`, if any. */
const javaMajor = ((): number | undefined => {
  const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, 'bin/java') : 'java'
  const result = spawnSync(java, ['-version'], { encoding: 'utf8' })
  if (result.status !== 0) return undefined
  const version = /version "(\d+)(?:\.(\d+))?/.exec(`${result.stderr}${result.stdout}`)
  if (version === null) return undefined
  return Number(version[1] === '1' ? version[2] : version[1])
})()

/** Whether the Gradle distribution the wrapper pins is downloaded already. */
const gradleCached = ((): boolean => {
  const properties = readFileSync(
    resolve(LIBRARY, 'gradle/wrapper/gradle-wrapper.properties'),
    'utf8',
  )
  const zip = /^distributionUrl=(.*)$/m.exec(properties)?.[1]?.split('/').at(-1)
  if (zip === undefined) return false
  const home = process.env.GRADLE_USER_HOME ?? resolve(homedir(), '.gradle')
  const dists = resolve(home, 'wrapper/dists', zip.replace(/\.zip$/, ''))
  return (
    existsSync(dists) &&
    readdirSync(dists).some((hash) => existsSync(resolve(dists, hash, `${zip}.ok`)))
  )
})()

/** The Android SDK's directory, from the environment or the library build's `local.properties`. */
const sdk = ((): string | undefined => {
  for (const name of ['ANDROID_HOME', 'ANDROID_SDK_ROOT']) {
    const value = process.env[name]
    if (value && existsSync(value)) return value
  }
  const properties = resolve(LIBRARY, 'local.properties')
  if (!existsSync(properties)) return undefined
  const line = readFileSync(properties, 'utf8')
    .split('\n')
    .find((entry) => entry.trim().startsWith('sdk.dir='))
  const value = line?.trim().slice('sdk.dir='.length)
  return value && existsSync(value) ? value : undefined
})()

const skipped =
  javaMajor === undefined
    ? 'no JDK here'
    : javaMajor < 17
      ? `the JDK here is ${javaMajor}, and the build needs 17 or later`
      : !gradleCached && process.env.PM_GRADLE !== '1'
        ? "the wrapper's Gradle is not downloaded; PM_GRADLE=1 downloads it"
        : sdk === undefined
          ? 'no Android SDK here'
          : undefined

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-starter-android-'))
const app = resolve(scratch, 'zephyr')

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
})

describe('the Android app init writes', () => {
  beforeAll(() => {
    const registry = buildRegistry(ROOT)
    const lines: string[] = []
    const { code } = run(
      { root: scratch, source: ROOT, registry, out: (line) => lines.push(line) },
      [
        'init',
        'zephyr',
        '--platform',
        'android',
        '--name',
        'Zephyr',
        '--id',
        'org.sample.gale',
        '--package',
        'net.sample.breeze',
      ],
    )
    expect(code, lines.join('\n')).toBe(0)
    // This checkout's library build in place of the published modules, as the starter has it.
    const settings = resolve(app, 'settings.gradle.kts')
    writeFileSync(
      settings,
      `${readFileSync(settings, 'utf8')}
includeBuild(${JSON.stringify(LIBRARY)}) {
    dependencySubstitution {
        substitute(module("com.github.metamorph-labs.polymorph:ui")).using(project(":ui"))
        substitute(module("com.github.metamorph-labs.polymorph:lint")).using(project(":lint"))
    }
}
`,
    )
    if (sdk !== undefined) writeFileSync(resolve(app, 'local.properties'), `sdk.dir=${sdk}\n`)
    // Reading the registry takes longer than a hook's default time when coverage is measured.
  }, 120_000)

  it('carries a Gradle wrapper that runs', () => {
    expect(statSync(resolve(app, 'gradlew')).mode & 0o111).not.toBe(0)
    expect(existsSync(resolve(app, 'gradle/wrapper/gradle-wrapper.jar'))).toBe(true)
  })

  it.skipIf(skipped !== undefined)(
    `compiles its renamed code and tests with its own wrapper${skipped ? ` (skipped: ${skipped})` : ''}`,
    async () => {
      const result = await promisify(execFile)(
        resolve(app, 'gradlew'),
        ['-p', app, ':app:compileDebugUnitTestKotlin', '--console=plain', '-q'],
        { timeout: TIMEOUT, maxBuffer: 64 * 1024 * 1024 },
      ).catch((error: { stdout?: string; stderr?: string; message: string }) => error)
      expect(
        'message' in result
          ? `${result.stdout ?? ''}\n${result.stderr ?? ''}\n${result.message}`
          : '',
      ).toBe('')
    },
    TIMEOUT,
  )
})
