import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { buildRegistry, type Registry } from '@polymorph/registry'
import { afterAll, describe, expect, it } from 'vitest'

import { run } from './cli'
import { InitError } from './init-error'
import {
  appleModules,
  appName,
  INCLUDED_BUILD,
  IN_THIS_REPOSITORY,
  NATIVE_PLATFORMS,
  planNativeInit,
  readStarter,
  readStarterTree,
  RELEASE_LINE,
  renderStarterBundle,
  STARTER_BUNDLE,
  STARTER_ID,
  STARTER_NAME,
  starterBundle,
  starterDir,
  SWIFT_BY_PATH,
  SWIFT_PACKAGE_URL,
  swiftByUrl,
  type NativePlan,
  type NativePlatform,
  type StarterFile,
} from './init-native'

/**
 * `polymorph init --platform ios|android`, without building anything: the
 * starter as init reads it, the app it writes, the names it checks, and the
 * command's output. `starter-ios.test.ts` and `starter-android.test.ts` at the
 * package root build the app it writes.
 *
 * The law that holds a starter and what init writes together maps a written
 * app back onto the starter: the app's names back to the starter's, the
 * release back to the starter's own way of naming Polymorph, and the README's
 * last section back in. The result must be the starter, file for file and
 * byte for byte, so the app differs from it by the rewrites `init-native.ts`
 * names and by nothing else. A second law says no name of the starter's is
 * left in what init writes, which catches a new use of a name no rewrite
 * covers.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry: Registry = buildRegistry(ROOT)
const version = registry.version

const scratch = mkdtempSync(resolve(tmpdir(), 'polymorph-init-native-'))
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true })
})

/** Names that appear nowhere in either starter, so mapping them back is exact. */
const NAMES = { name: 'Zephyr', id: 'org.sample.gale', package: 'net.sample.breeze' }

const plan = (platform: NativePlatform, options: Partial<typeof NAMES> = NAMES): NativePlan =>
  planNativeInit(registry, readStarterTree(ROOT, platform), {
    platform,
    dir: '/somewhere/zephyr',
    ...(options.name === undefined ? {} : { name: options.name }),
    ...(options.id === undefined ? {} : { id: options.id }),
    ...(platform === 'android' && options.package !== undefined
      ? { package: options.package }
      : {}),
  })

const text = (contents: Buffer): string => contents.toString('utf8')
const isText = (path: string): boolean => !/\.(png|jar)$/.test(path)

/** A file of the starter, as text. */
const starterText = (platform: NativePlatform, path: string): string =>
  readFileSync(resolve(ROOT, starterDir(platform), path), 'utf8')

/** The first match of `pattern` in a starter's file. */
const held = (platform: NativePlatform, path: string, pattern: RegExp): string =>
  pattern.exec(starterText(platform, path))?.[0] ?? ''

/**
 * A written app mapped back onto the starter: each name of the app's replaced
 * by the starter's, and each block init rewrote put back as the starter has it.
 */
function mappedBack(platform: NativePlatform, written: NativePlan): Map<string, StarterFile> {
  const back = (path: string, contents: string): string => {
    let source = contents
    if (platform === 'ios') {
      if (path === 'Package.swift') source = source.replace(swiftByUrl(version), SWIFT_BY_PATH)
      if (path === 'README.md') source += held('ios', 'README.md', IN_THIS_REPOSITORY)
      source = source.replaceAll(NAMES.id, STARTER_ID)
    } else {
      if (path === 'settings.gradle.kts') {
        source = source.replace(
          `rootProject.name = "${NAMES.name}"`,
          'rootProject.name = "starter"',
        )
        source += held('android', 'settings.gradle.kts', INCLUDED_BUILD)
      }
      if (path === 'app/build.gradle.kts') {
        source = source.replace(
          `val polymorph = "v${version}"`,
          held('android', 'app/build.gradle.kts', RELEASE_LINE),
        )
      }
      if (path === 'README.md') source += held('android', 'README.md', IN_THIS_REPOSITORY)
      source = source
        .replaceAll(`${NAMES.id}/${NAMES.package}.MainActivity`, `${STARTER_ID}/.MainActivity`)
        .replaceAll(NAMES.id, STARTER_ID)
        .replaceAll(NAMES.package, STARTER_ID)
        .replaceAll(NAMES.package.replaceAll('.', '/'), STARTER_ID.replaceAll('.', '/'))
    }
    return source.replaceAll(NAMES.name, STARTER_NAME)
  }
  const backPath = (path: string): string =>
    path
      .replaceAll(NAMES.package.replaceAll('.', '/'), STARTER_ID.replaceAll('.', '/'))
      .replaceAll(NAMES.name, STARTER_NAME)
  return new Map(
    written.steps.map((step) => {
      const path = backPath(step.path)
      const contents = isText(step.path)
        ? Buffer.from(back(path, text(step.contents)), 'utf8')
        : step.contents
      return [path, { path, contents, executable: step.executable }]
    }),
  )
}

describe('the starter, as init reads it', () => {
  it.each(NATIVE_PLATFORMS)('takes every file of the %s starter git keeps', (platform) => {
    const dir = starterDir(platform)
    const kept = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard', '--', dir],
      { cwd: ROOT, encoding: 'utf8' },
    )
      .split('\n')
      .filter((path) => path !== '' && existsSync(resolve(ROOT, path)))
      .map((path) => path.slice(dir.length + 1))
      .sort()
    const read = readStarterTree(ROOT, platform).map((file) => file.path)
    const carried = platform === 'android' ? ['gradle/', 'gradlew', 'gradlew.bat'] : []
    expect(read.filter((path) => !carried.some((extra) => path.startsWith(extra))).sort()).toEqual(
      kept,
    )
    expect(kept).toContain('.gitignore')
  })

  it('carries the Gradle wrapper of the library build into an Android app', () => {
    const files = new Map(readStarterTree(ROOT, 'android').map((file) => [file.path, file]))
    for (const path of [
      'gradlew',
      'gradlew.bat',
      'gradle/wrapper/gradle-wrapper.jar',
      'gradle/wrapper/gradle-wrapper.properties',
    ]) {
      expect(
        files.get(path)?.contents.equals(readFileSync(resolve(ROOT, 'platforms/android', path))),
        path,
      ).toBe(true)
    }
    expect(files.get('gradlew')?.executable).toBe(true)
    expect(files.get('emit.sh')?.executable).toBe(true)
  })

  it('reads the same files from the bundle the published tools ship', () => {
    const shipped = resolve(scratch, 'shipped')
    mkdirSync(shipped, { recursive: true })
    writeFileSync(resolve(shipped, STARTER_BUNDLE), renderStarterBundle(starterBundle(ROOT)))
    for (const platform of NATIVE_PLATFORMS) {
      const fromTree = readStarterTree(ROOT, platform)
      const fromBundle = readStarter(shipped, platform)
      expect(fromBundle.map((file) => [file.path, file.executable])).toEqual(
        fromTree.map((file) => [file.path, file.executable]),
      )
      fromTree.forEach((file, index) => {
        expect(fromBundle[index]?.contents.equals(file.contents), file.path).toBe(true)
      })
    }
    // The bundle keeps the binary files' bytes.
    const bundle = starterBundle(ROOT)
    expect(bundle.android.find((file) => file.path.endsWith('.jar'))?.base64).toBeDefined()
    expect(bundle.ios.find((file) => file.path.endsWith('.png'))?.base64).toBeDefined()
  })

  it('reads a checkout’s tree where the source ships no bundle', () => {
    expect(existsSync(resolve(ROOT, STARTER_BUNDLE))).toBe(false)
    expect(readStarter(ROOT, 'ios').map((file) => file.path)).toEqual(
      readStarterTree(ROOT, 'ios').map((file) => file.path),
    )
  })
})

describe('the app init writes', () => {
  it.each(NATIVE_PLATFORMS)(
    'is the %s starter with the named rewrites and nothing else',
    (platform) => {
      const starter = new Map(readStarterTree(ROOT, platform).map((file) => [file.path, file]))
      const back = mappedBack(platform, plan(platform))
      expect([...back.keys()].sort()).toEqual([...starter.keys()].sort())
      for (const [path, file] of starter) {
        const mapped = back.get(path)
        expect(mapped?.executable, path).toBe(file.executable)
        if (isText(path))
          expect(text(mapped?.contents ?? Buffer.alloc(0)), path).toBe(text(file.contents))
        else expect(mapped?.contents.equals(file.contents), path).toBe(true)
      }
    },
  )

  it.each(NATIVE_PLATFORMS)('keeps no name of the %s starter’s', (platform) => {
    for (const step of plan(platform).steps) {
      expect(step.path, step.path).not.toMatch(/starter/i)
      if (!isText(step.path)) continue
      const contents = text(step.contents)
      expect(contents, step.path).not.toMatch(/starter/i)
      expect(contents, step.path).not.toContain('../../..')
      expect(contents, step.path).not.toContain('includeBuild')
      expect(contents, step.path).not.toContain('## In this repository')
    }
  })

  it('names Polymorph on iOS by URL, from this release', () => {
    const manifest = plan('ios').steps.find((step) => step.path === 'Package.swift')
    expect(text(manifest?.contents ?? Buffer.alloc(0))).toContain(
      `.package(url: "${SWIFT_PACKAGE_URL}", from: "${version}"),`,
    )
    expect(plan('ios').polymorph).toBe(`${SWIFT_PACKAGE_URL} from ${version}`)
  })

  it('names Polymorph on Android by its JitPack coordinates, at this release', () => {
    const build = plan('android').steps.find((step) => step.path === 'app/build.gradle.kts')
    const contents = text(build?.contents ?? Buffer.alloc(0))
    expect(contents).toContain(`val polymorph = "v${version}"`)
    expect(contents).toContain(
      'implementation("com.github.metamorph-labs.polymorph:ui:$polymorph")',
    )
    expect(contents).toContain(`applicationId = "${NAMES.id}"`)
    expect(contents).toContain(`namespace = "${NAMES.package}"`)
  })

  it.each([
    ['ios', 'Sources/ZephyrKit/HomeView.swift'],
    ['android', 'app/src/main/kotlin/net/sample/breeze/HomeScreen.kt'],
  ] as const)(
    'runs the %s emitter at this release, onto the renamed screen',
    (platform, screen) => {
      // `emit.sh` with a stand-in for npx that prints what it was asked to run.
      const app = resolve(scratch, `emit-${platform}`)
      for (const step of plan(platform).steps) {
        mkdirSync(resolve(app, step.path, '..'), { recursive: true })
        writeFileSync(resolve(app, step.path), step.contents)
      }
      const bin = resolve(scratch, `bin-${platform}`)
      mkdirSync(bin, { recursive: true })
      writeFileSync(resolve(bin, 'npx'), '#!/bin/sh\necho "$@"\n')
      chmodSync(resolve(bin, 'npx'), 0o755)
      const said = execFileSync('sh', [resolve(app, 'emit.sh')], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` },
      })
      expect(said.trim()).toBe(
        `-y @metamorph-labs/polymorph@${version} emit Screens/home.json ${screen}`,
      )
    },
  )

  it('names the activity by the application id and the class by the package', () => {
    const android = plan('android')
    const readme = text(
      android.steps.find((step) => step.path === 'README.md')?.contents ?? Buffer.alloc(0),
    )
    expect(readme).toContain(`adb shell am start -n ${NAMES.id}/${NAMES.package}.MainActivity`)
    // The package is the id unless named, and the launch then names the class from the id.
    const same = plan('android', { name: 'Zephyr', id: 'org.sample.gale' })
    expect(same.names.package).toBe('org.sample.gale')
    const sameReadme = text(
      same.steps.find((step) => step.path === 'README.md')?.contents ?? Buffer.alloc(0),
    )
    expect(sameReadme).toContain('adb shell am start -n org.sample.gale/.MainActivity')
  })

  it('refuses a starter that no longer holds what a rewrite changes', () => {
    const starter = readStarterTree(ROOT, 'ios').map((file) =>
      file.path === 'Package.swift'
        ? { ...file, contents: Buffer.from(text(file.contents).replace(SWIFT_BY_PATH, ''), 'utf8') }
        : file,
    )
    expect(() =>
      planNativeInit(registry, starter, { platform: 'ios', dir: '/x/app', name: 'Zephyr' }),
    ).toThrow(/holds Polymorph by its path in Package\.swift 0 times/)
  })
})

describe('the names', () => {
  it('derives the app’s name from the directory', () => {
    expect(appName('/x/my-app')).toBe('MyApp')
    expect(appName('/x/hello_world 2')).toBe('HelloWorld2')
    expect(appName('/x/2048-puzzle')).toBe('Puzzle')
    expect(appName('/x/---')).toBe('App')
    expect(appName('/x/myApp')).toBe('MyApp')
  })

  it('derives a placeholder identifier, and the package from the id on Android', () => {
    const ios = planNativeInit(registry, readStarterTree(ROOT, 'ios'), {
      platform: 'ios',
      dir: '/x/my-app',
    })
    expect(ios.names).toEqual({
      name: 'MyApp',
      id: 'com.example.myapp',
      package: null,
      placeholderId: true,
    })
    const android = planNativeInit(registry, readStarterTree(ROOT, 'android'), {
      platform: 'android',
      dir: '/x/my-app',
    })
    expect(android.names).toEqual({
      name: 'MyApp',
      id: 'com.example.myapp',
      package: 'com.example.myapp',
      placeholderId: true,
    })
  })

  const refusal = (platform: NativePlatform, options: Record<string, string>): string => {
    try {
      planNativeInit(registry, readStarterTree(ROOT, platform), {
        platform,
        dir: '/x/app',
        ...options,
        apple: new Set(['HomeKit', 'Photos', 'SwiftUI']),
      })
    } catch (error) {
      if (error instanceof InitError) return error.message
      throw error
    }
    return ''
  }

  it('holds a name to a capital letter, then letters and digits', () => {
    for (const name of ['myApp', 'My-App', 'My App', '9Lives']) {
      expect(refusal('ios', { name }), name).toContain('cannot name the app')
      expect(refusal('android', { name }), name).toContain('cannot name the app')
    }
    expect(refusal('ios', { name: 'Ledger2' })).toBe('')
  })

  it('refuses an iOS name whose modules Apple or Polymorph already ship', () => {
    expect(refusal('ios', { name: 'Home' })).toContain('the Swift module HomeKit, which Apple')
    expect(refusal('ios', { name: 'Photos' })).toContain('the Swift module Photos, which Apple')
    expect(refusal('ios', { name: 'PolymorphUI' })).toContain('which Polymorph already ships')
    expect(refusal('ios', { name: 'PolymorphShop' })).toBe('')
    expect(refusal('ios', { name: 'XCTest' })).toContain('XCTest')
    // Android has no Swift module to hide.
    expect(refusal('android', { name: 'Home' })).toBe('')
  })

  it('holds a bundle identifier to reverse-DNS with letters, digits and hyphens', () => {
    expect(refusal('ios', { id: 'com.example.my-app' })).toBe('')
    expect(refusal('ios', { id: 'com.example.my_app' })).toContain('not a bundle identifier')
    expect(refusal('ios', { id: 'myapp' })).toContain('not a bundle identifier')
    expect(refusal('ios', { id: 'com..app' })).toContain('not a bundle identifier')
  })

  it('holds an application id to parts that start with a letter', () => {
    expect(refusal('android', { id: 'com.example.my_app' })).toBe('')
    expect(refusal('android', { id: 'com.example.my-app' })).toContain('not an application id')
    expect(refusal('android', { id: 'com.1example' })).toContain('not an application id')
    expect(refusal('android', { id: 'myapp' })).toContain('not an application id')
  })

  it('holds a Kotlin package to Java’s and Kotlin’s rules, and keeps it out of taken packages', () => {
    expect(refusal('android', { package: 'com.example.new' })).toContain(
      '"new" is a word Java or Kotlin reserves',
    )
    expect(refusal('android', { package: 'com.example.fun' })).toContain(
      '"fun" is a word Java or Kotlin reserves',
    )
    expect(refusal('android', { package: 'java.app' })).toContain('java belongs to the platform')
    expect(refusal('android', { package: 'dev.polymorph.app' })).toContain('belongs to Polymorph')
    expect(refusal('android', { package: 'app' })).toContain('two parts or more')
    // A lawful id that is no lawful package asks for one.
    expect(refusal('android', { id: 'com.example.object' })).toContain(
      'unless --package names another',
    )
    expect(refusal('android', { id: 'com.example.object', package: 'com.example.objects' })).toBe(
      '',
    )
  })

  it('takes no Kotlin package on iOS', () => {
    expect(refusal('ios', { package: 'com.example.app' })).toContain('Android')
  })

  it.skipIf(process.platform !== 'darwin' || appleModules() === null)(
    'reads the modules the Mac’s SDKs ship, where Xcode is installed',
    () => {
      const modules = appleModules()
      expect(modules?.has('SwiftUI')).toBe(true)
      expect(modules?.has('HomeKit')).toBe(true)
      expect(modules?.has('AppKit')).toBe(true)
    },
  )
})

describe('the command', () => {
  function cli(argv: string[]) {
    const lines: string[] = []
    // No programs: a native app runs no emitter and no server while it is written.
    const outcome = run(
      { root: scratch, source: ROOT, registry, out: (line) => lines.push(line) },
      argv,
    )
    return { code: outcome.code, output: lines.join('\n') }
  }

  it('lists the app on a dry run, and writes nothing', () => {
    const { code, output } = cli(['init', 'dry-ios', '--platform', 'ios', '--dry-run'])
    expect(code, output).toBe(0)
    expect(output).toContain('  app        DryIos (iOS)')
    expect(output).toContain('  id         com.example.dryios')
    expect(output).toContain(`  polymorph  ${SWIFT_PACKAGE_URL} from ${version}`)
    expect(output).toContain('    DryIos.xcodeproj/project.pbxproj')
    expect(existsSync(resolve(scratch, 'dry-ios'))).toBe(false)
  })

  it.each(NATIVE_PLATFORMS)('writes the %s app into the directory', (platform) => {
    const { code, output } = cli(['init', `written-${platform}`, '--platform', platform])
    expect(code, output).toBe(0)
    const app = resolve(scratch, `written-${platform}`)
    const expected = plan(platform, { name: `Written${platform === 'ios' ? 'Ios' : 'Android'}` })
    for (const step of expected.steps) {
      expect(existsSync(resolve(app, step.path)), step.path).toBe(true)
      expect((statSync(resolve(app, step.path)).mode & 0o111) !== 0, step.path).toBe(
        step.executable,
      )
    }
    expect(output).toContain('is a placeholder that no store takes')
    expect(output).toContain(`at release ${version}`)
    expect(output).toContain(
      platform === 'ios'
        ? `cd written-ios && swift test`
        : 'cd written-android && ./gradlew :app:assembleDebug',
    )
    expect(readdirSync(app)).toContain('.gitignore')
  })

  it('refuses a directory with files in it', () => {
    mkdirSync(resolve(scratch, 'full'), { recursive: true })
    writeFileSync(resolve(scratch, 'full/notes.txt'), 'mine\n')
    const { code, output } = cli(['init', 'full', '--platform', 'android'])
    expect(code).toBe(1)
    expect(output).toContain('is not empty')
  })

  it('refuses a platform it does not know, and flags of the other kind of app', () => {
    expect(cli(['init', 'x', '--platform', 'watch']).output).toContain(
      'there is no platform called "watch" — web, ios, android',
    )
    const web = cli(['init', 'x', '--platform', 'ios', '--framework', 'vue', '--system', 'pastel'])
    expect(web.code).toBe(1)
    expect(web.output).toContain('--framework, --system are for a web app')
    const native = cli(['init', 'x', '--id', 'com.example.x'])
    expect(native.code).toBe(1)
    expect(native.output).toContain('--id is for a native app')
    expect(existsSync(resolve(scratch, 'x'))).toBe(false)
  })

  it('says why a name is refused, and writes nothing', () => {
    const { code, output } = cli(['init', 'bad-name', '--platform', 'ios', '--name', 'bad'])
    expect(code).toBe(1)
    expect(output).toContain('"bad" cannot name the app')
    expect(existsSync(resolve(scratch, 'bad-name'))).toBe(false)
  })
})
