#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/**
 * The last step of `pnpm gate:ios`: the iOS starter (`platforms/ios/Starter`)
 * as a person runs it.
 *
 * `swift build` and `swift test` in `platforms/ios/Starter`, earlier in the
 * gate, build the starter's library with the red rules applied and run its
 * unit test on macOS. This script builds the app from `Starter.xcodeproj` for
 * an iPhone simulator and runs its UI test there, which launches each screen.
 * The simulator is created for the run and deleted afterwards, as
 * `ios-audit.mjs` does, on the device type the audit's threshold names where
 * the newest iOS runtime has it, and otherwise the runtime's first iPhone.
 * Without Xcode or an iOS simulator runtime it says why and exits 0.
 */

const ROOT = resolve(import.meta.dirname, '..')
const PROJECT = resolve(ROOT, 'platforms/ios/Starter/Starter.xcodeproj')
/** How long the build and the UI test may take before they are stopped. */
const TIMEOUT_MS = 30 * 60 * 1000

const say = (line) => console.error(`ios-starter: ${line}`)

function run(command, args, { timeout } = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    timeout,
  })
  return {
    ok: result.status === 0,
    out: `${result.stdout ?? ''}${result.stderr ?? ''}`,
    error: result.error,
  }
}

if (process.platform !== 'darwin' || !run('xcrun', ['--find', 'xcodebuild']).ok) {
  say('skipped — there is no Xcode here, so the starter cannot be built for iOS')
  process.exit(0)
}
const runtime = JSON.parse(run('xcrun', ['simctl', 'list', 'runtimes', '--json']).out || '{}')
  .runtimes?.filter((each) => each.isAvailable !== false && each.platform === 'iOS')
  .sort((a, b) => String(b.version).localeCompare(String(a.version), 'en', { numeric: true }))[0]
if (!runtime) {
  say('skipped — no iOS simulator runtime is installed (`xcodebuild -downloadPlatform iOS`)')
  process.exit(0)
}
const wanted = JSON.parse(
  readFileSync(resolve(ROOT, 'scripts/native-audits/thresholds.json'), 'utf8'),
).ios.device
const types = runtime.supportedDeviceTypes ?? []
const type =
  types.find((each) => each.name === wanted) ??
  types.find((each) => each.productFamily === 'iPhone')
if (!type) {
  say(`failed — ${runtime.name} supports no iPhone`)
  process.exit(1)
}
const created = run('xcrun', [
  'simctl',
  'create',
  `Polymorph Starter ${process.pid}`,
  type.identifier,
  runtime.identifier,
])
if (!created.ok) {
  process.stderr.write(created.out)
  say(`failed — could not create an ${type.name} simulator on ${runtime.name}`)
  process.exit(1)
}
const udid = created.out.trim()
const work = mkdtempSync(join(tmpdir(), 'polymorph-starter-'))
// Xcode's test services can hold the device for a few seconds after the run.
process.on('exit', () => {
  rmSync(work, { recursive: true, force: true })
  for (let attempt = 0; attempt < 10; attempt += 1) {
    run('xcrun', ['simctl', 'shutdown', udid])
    if (run('xcrun', ['simctl', 'delete', udid]).ok) return
    spawnSync('sleep', ['1'])
  }
  say(`the simulator it created remains: xcrun simctl delete ${udid}`)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1))

const on = `${type.name} (${runtime.name})`
say(`building the starter and running its UI test on a new ${on} simulator`)
// The plugin is trusted here as Xcode asks a person to trust it once.
const test = run(
  'xcodebuild',
  [
    'test',
    '-quiet',
    '-project',
    PROJECT,
    '-scheme',
    'Starter',
    '-destination',
    `platform=iOS Simulator,id=${udid}`,
    '-derivedDataPath',
    join(work, 'DerivedData'),
    '-skipPackagePluginValidation',
    'CODE_SIGNING_ALLOWED=NO',
  ],
  { timeout: TIMEOUT_MS },
)
if (!test.ok) {
  process.stderr.write(test.out)
  say(
    test.error?.code === 'ETIMEDOUT'
      ? `failed — the build and UI test did not finish in ${TIMEOUT_MS / 60000} minutes`
      : `failed — the starter did not build, or its UI test failed, on ${on}`,
  )
  process.exit(1)
}
say(`the starter builds and its UI test passes on ${on}`)
