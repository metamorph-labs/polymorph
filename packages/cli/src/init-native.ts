import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

import type { Registry } from '@polymorph/registry'

import { InitError } from './init-error'
import { row } from './readings'

/**
 * `polymorph init <dir> --platform ios` and `--platform android`: a native app
 * written from the platform's starter, `platforms/ios/Starter` or
 * `platforms/android/starter`.
 *
 * The starter is the one source. Init copies every file of it and changes a
 * fixed list of things, each named here as a rewrite (`IOS_REWRITES`,
 * `ANDROID_REWRITES`): the starter's name, `Starter`, becomes the app's, in
 * the files and in their paths; `dev.polymorph.starter` becomes the app's
 * bundle identifier on iOS, and its application id and Kotlin package on
 * Android; Polymorph, which the starter names by its path in this repository,
 * is named at the release this command line is (the registry's version), by
 * URL in `Package.swift` and by its JitPack coordinates in
 * `app/build.gradle.kts`; and the README's last section, about the starter in
 * this repository, is left out. An Android app also carries the Gradle
 * wrapper of `platforms/android`, because the starter runs on that one.
 *
 * Each rewrite says how often the starter holds what it changes, and a starter
 * that no longer holds it is refused before anything is written, so the
 * starter and the rewrites cannot drift apart unnoticed.
 * `init-native.test.ts` writes each starter and maps what it wrote back onto
 * the starter, which must give the starter again, file for file.
 *
 * The starter is read from a checkout's tree, every file but what its own
 * `.gitignore` leaves out. The published tools carry no tree: their build
 * writes the same files into one bundle (`STARTER_BUNDLE`), with their bytes
 * and whether each is executable, because npm leaves every `.gitignore` out of
 * a package and a bundle keeps it.
 */

/** The platforms `init` writes a native app for. */
export const NATIVE_PLATFORMS = ['ios', 'android'] as const
export type NativePlatform = (typeof NATIVE_PLATFORMS)[number]

/** What `--platform` takes: `web`, the default, and the native platforms. */
export const PLATFORMS = ['web', ...NATIVE_PLATFORMS] as const

export const isNativePlatform = (platform: string | undefined): platform is NativePlatform =>
  (NATIVE_PLATFORMS as readonly (string | undefined)[]).includes(platform)

/** The repository a Swift package adds Polymorph by. SwiftPM reads the version from its tags. */
export const SWIFT_PACKAGE_URL = 'https://github.com/metamorph-labs/polymorph'

/** JitPack's group for the Android modules it builds from the repository's tags. */
export const JITPACK_GROUP = 'com.github.metamorph-labs.polymorph'

/** Where each starter is in the repository, and the files from elsewhere an app carries. */
const STARTERS: Readonly<
  Record<NativePlatform, { dir: string; extras: readonly { path: string; from: string }[] }>
> = {
  ios: { dir: 'platforms/ios/Starter', extras: [] },
  android: {
    dir: 'platforms/android/starter',
    // The Gradle wrapper of the library build, which the starter runs on in this repository.
    extras: [
      'gradlew',
      'gradlew.bat',
      'gradle/wrapper/gradle-wrapper.jar',
      'gradle/wrapper/gradle-wrapper.properties',
    ].map((path) => ({ path, from: `platforms/android/${path}` })),
  },
}

/** The starter's directory in the repository. */
export const starterDir = (platform: NativePlatform): string => STARTERS[platform].dir

/** How a sentence names each platform. */
const PLATFORM_NAMES: Readonly<Record<NativePlatform, string>> = {
  ios: 'iOS',
  android: 'Android',
}

/* -------------------------------------------------------------------------- */
/* The starter's files                                                        */
/* -------------------------------------------------------------------------- */

/** One file of a starter, at its path in the starter. */
export interface StarterFile {
  path: string
  contents: Buffer
  executable: boolean
}

/** Files a walk never takes: what the Finder leaves in a directory. */
const NEVER = new Set(['.DS_Store'])

/**
 * Whether a starter's own `.gitignore` leaves out a file or directory, by its
 * name. The starters' patterns are names and `*` globs, matched at any depth,
 * with a trailing `/` for a directory. Any other form of pattern is refused,
 * so a starter that adds one changes this reader too, and the law that holds
 * the walk to git's own list of the starter's files says when it has not.
 */
function ignoreRules(
  text: string,
  platform: NativePlatform,
): (name: string, directory: boolean) => boolean {
  const rules = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      const directoryOnly = line.endsWith('/')
      const pattern = directoryOnly ? line.slice(0, -1) : line
      if (/[/!\\[\]?]|\*\*/.test(pattern)) {
        throw new InitError(
          `polymorph init: the ${PLATFORM_NAMES[platform]} starter's .gitignore has a pattern ` +
            `init cannot read, "${line}": it reads names and * globs only`,
        )
      }
      const escaped = pattern.split('*').map((part) => part.replace(/[.+^${}()|]/g, '\\$&'))
      return { directoryOnly, match: new RegExp(`^${escaped.join('.*')}$`) }
    })
  return (name, directory) =>
    rules.some((rule) => (directory || !rule.directoryOnly) && rule.match.test(name))
}

const fileAt = (file: string, path: string): StarterFile => ({
  path,
  contents: readFileSync(file),
  executable: (statSync(file).mode & 0o111) !== 0,
})

/**
 * A starter as `init` copies it, from a checkout: every file of its directory
 * that its `.gitignore` keeps, and the files it carries from elsewhere, each
 * at its path in the app, sorted by path.
 */
export function readStarterTree(root: string, platform: NativePlatform): StarterFile[] {
  const starter = STARTERS[platform]
  const base = resolve(root, starter.dir)
  const ignored = ignoreRules(readFileSync(resolve(base, '.gitignore'), 'utf8'), platform)
  const files: StarterFile[] = []
  const walk = (at: string): void => {
    for (const entry of readdirSync(resolve(base, at), { withFileTypes: true })) {
      const path = at === '' ? entry.name : `${at}/${entry.name}`
      if (NEVER.has(entry.name) || ignored(entry.name, entry.isDirectory())) continue
      if (entry.isDirectory()) walk(path)
      else if (entry.isFile()) files.push(fileAt(resolve(base, path), path))
    }
  }
  walk('')
  for (const extra of starter.extras) files.push(fileAt(resolve(root, extra.from), extra.path))
  return files.sort((a, b) => a.path.localeCompare(b.path))
}

/** Where the published tools carry the starters, relative to the source root they ship. */
export const STARTER_BUNDLE = 'starters.json'

/** One file in the bundle: its text when it is UTF-8, its bytes in base64 otherwise. */
interface BundledFile {
  path: string
  text?: string
  base64?: string
  executable?: true
}

export type StarterBundle = Readonly<Record<NativePlatform, readonly BundledFile[]>>

/** A file's contents as text, or `null` when its bytes are not UTF-8 text. */
function textOf(contents: Buffer): string | null {
  if (contents.includes(0)) return null
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(contents)
    return Buffer.from(text, 'utf8').equals(contents) ? text : null
  } catch {
    return null
  }
}

/** Both starters as one bundle, read from a checkout. The tools' build writes it. */
export function starterBundle(root: string): StarterBundle {
  const bundled = (platform: NativePlatform): BundledFile[] =>
    readStarterTree(root, platform).map((file) => {
      const text = textOf(file.contents)
      return {
        path: file.path,
        ...(text === null ? { base64: file.contents.toString('base64') } : { text }),
        ...(file.executable ? { executable: true as const } : {}),
      }
    })
  return { ios: bundled('ios'), android: bundled('android') }
}

export const renderStarterBundle = (bundle: StarterBundle): string => `${JSON.stringify(bundle)}\n`

/**
 * A starter's files from `source`: the bundle the published tools ship, or,
 * where `source` ships none, the starter's directory in the checkout.
 */
export function readStarter(source: string, platform: NativePlatform): StarterFile[] {
  const bundle = resolve(source, STARTER_BUNDLE)
  if (!existsSync(bundle)) return readStarterTree(source, platform)
  const files = (JSON.parse(readFileSync(bundle, 'utf8')) as StarterBundle)[platform]
  return files.map((file) => ({
    path: file.path,
    contents:
      file.text === undefined
        ? Buffer.from(file.base64 ?? '', 'base64')
        : Buffer.from(file.text, 'utf8'),
    executable: file.executable === true,
  }))
}

/* -------------------------------------------------------------------------- */
/* The names                                                                  */
/* -------------------------------------------------------------------------- */

/** The names a native app carries in place of the starter's. */
export interface NativeNames {
  /** The app's name: its Xcode project, targets and types, or its Gradle project, label and theme. */
  name: string
  /** The bundle identifier on iOS, the application id on Android. */
  id: string
  /** Android's Kotlin package, which is also its namespace. `null` on iOS. */
  package: string | null
  /** Whether the identifier is the placeholder `init` derived, not one the command named. */
  placeholderId: boolean
}

/** An app's name: a type name in Swift and Kotlin, and a Gradle project's name. */
const NAME = /^[A-Z][A-Za-z0-9]*$/

/** A bundle identifier: reverse-DNS, with letters, digits and hyphens in each part. */
const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/

/** An application id: two parts or more, each a letter, then letters, digits and underscores. */
const APPLICATION_ID = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/

/** A Kotlin package that is also a Java one, as an Android namespace is: two parts or more. */
const PACKAGE = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$/

/**
 * The words neither Java nor Kotlin takes as a part of a package. An Android
 * namespace is the package of the generated Java `R` class, so it is held to
 * both languages' reserved words.
 */
const RESERVED = new Set([
  ...['abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class'],
  ...['const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'false'],
  ...['final', 'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof'],
  ...['int', 'interface', 'long', 'native', 'new', 'null', 'package', 'private', 'protected'],
  ...['public', 'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized'],
  ...['this', 'throw', 'throws', 'transient', 'true', 'try', 'void', 'volatile', 'while', '_'],
  ...['as', 'fun', 'in', 'is', 'object', 'typealias', 'typeof', 'val', 'var', 'when'],
])

/**
 * Packages an app's code may not be in: the JVM's and Kotlin's own, Android's,
 * and Polymorph's, whose classes the app's would sit beside.
 */
const TAKEN_PACKAGES = ['java', 'kotlin', 'android', 'androidx', 'dev.polymorph']

/** Polymorph's Swift modules, which an app's would sit beside. */
const POLYMORPH_MODULES = [
  'PolymorphTokens',
  'PolymorphUI',
  'PolymorphLint',
  'PolymorphLintCommand',
  'PolymorphLintRules',
  'PolymorphLintTool',
]

/** The test frameworks, which Xcode ships outside the SDKs `appleModules` reads. */
const TEST_MODULES = ['XCTest', 'Testing']

/** `my-app` -> `MyApp`: each word of the directory's name capitalised, digits leading it dropped. */
export function appName(dir: string): string {
  const words = basename(dir)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
  const name = words
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join('')
    .replace(/^[0-9]+/, '')
  return name === '' ? 'App' : name
}

/** Why a Kotlin package is not lawful, or `null` when it is. */
function packageFault(value: string): string | null {
  if (!PACKAGE.test(value)) {
    return 'a Kotlin package is two parts or more, each a letter or _, then letters, digits and _'
  }
  const reserved = value.split('.').find((part) => RESERVED.has(part))
  if (reserved !== undefined) return `"${reserved}" is a word Java or Kotlin reserves`
  const taken = TAKEN_PACKAGES.find((root) => value === root || value.startsWith(`${root}.`))
  if (taken !== undefined)
    return `${taken} belongs to ${taken === 'dev.polymorph' ? 'Polymorph' : 'the platform'}`
  return null
}

/**
 * The names a native app is written with: the ones the command names, checked,
 * and the rest derived from the directory. The identifier's placeholder is
 * `com.example.<name>`, which every store refuses, so an app cannot ship with
 * it by accident.
 *
 * On iOS the app's name is also a Swift module's (the app target's), and with
 * `Kit` after it the library's. `apple` is every module the Mac's SDKs ship,
 * or `null` where there is no Xcode; a name that makes one of them is refused,
 * because whichever module Swift finds first hides the other.
 */
export function nativeNames(
  platform: NativePlatform,
  dir: string,
  given: { name?: string; id?: string; package?: string },
  apple: ReadonlySet<string> | null = null,
): NativeNames {
  const name = given.name ?? appName(dir)
  if (!NAME.test(name)) {
    throw new InitError(
      `polymorph init: "${name}" cannot name the app — a name is a capital letter, then letters ` +
        'and digits (MyApp), because it names types and targets. Name it with --name.',
    )
  }
  if (platform === 'ios') {
    if (given.package !== undefined) {
      throw new InitError('polymorph init: --package names the Kotlin package of an Android app')
    }
    const modules = [name, `${name}Kit`, `${name}KitTests`, `${name}UITests`]
    const ours = modules.find((module) => POLYMORPH_MODULES.includes(module))
    const apples = modules.find((module) => TEST_MODULES.includes(module) || apple?.has(module))
    const clash = ours ?? apples
    if (clash !== undefined) {
      throw new InitError(
        `polymorph init: the name ${name} makes the Swift module ${clash}, which ` +
          `${clash === ours ? 'Polymorph' : 'Apple'} already ships, and one would hide the ` +
          'other — name the app with --name',
      )
    }
  }

  const id = given.id ?? `com.example.${name.toLowerCase()}`
  if (platform === 'ios' && !BUNDLE_ID.test(id)) {
    throw new InitError(
      `polymorph init: "${id}" is not a bundle identifier — it is reverse-DNS, two parts or ` +
        'more, with letters, digits and hyphens in each (com.example.myapp)',
    )
  }
  if (platform === 'android' && !APPLICATION_ID.test(id)) {
    throw new InitError(
      `polymorph init: "${id}" is not an application id — it is two parts or more, each a ` +
        'letter, then letters, digits and underscores (com.example.myapp)',
    )
  }

  let kotlinPackage: string | null = null
  if (platform === 'android') {
    kotlinPackage = given.package ?? id
    const fault = packageFault(kotlinPackage)
    if (fault !== null) {
      throw new InitError(
        given.package === undefined
          ? `polymorph init: the application id ${id} is also the Kotlin package unless ` +
              `--package names another, and as a package it is refused: ${fault}`
          : `polymorph init: "${kotlinPackage}" cannot be the Kotlin package: ${fault}`,
      )
    }
  }
  return { name, id, package: kotlinPackage, placeholderId: given.id === undefined }
}

/**
 * Every Swift module the Mac's iOS and macOS SDKs ship, or `null` where there
 * is no Xcode to ask. An iOS app's name is checked against them.
 */
export function appleModules(): ReadonlySet<string> | null {
  if (process.platform !== 'darwin') return null
  const modules = new Set<string>()
  for (const sdk of ['iphonesimulator', 'macosx']) {
    let path: string
    try {
      path = execFileSync('xcrun', ['--sdk', sdk, '--show-sdk-path'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim()
    } catch {
      continue
    }
    for (const [dir, suffix] of [
      ['System/Library/Frameworks', '.framework'],
      ['usr/lib/swift', '.swiftmodule'],
    ] as const) {
      const at = resolve(path, dir)
      if (!existsSync(at)) continue
      for (const entry of readdirSync(at)) {
        if (entry.endsWith(suffix)) modules.add(entry.slice(0, -suffix.length))
      }
    }
  }
  return modules.size === 0 ? null : modules
}

/* -------------------------------------------------------------------------- */
/* The rewrites                                                               */
/* -------------------------------------------------------------------------- */

/**
 * One thing a written app changes in the starter. A rewrite with a `file`
 * changes that file, which holds `from` exactly once. One without changes
 * every text file, which between them hold `from` at least once, and with
 * `paths` the paths of the files too.
 */
export interface Rewrite {
  /** What it changes, as the refusal names it. */
  what: string
  from: string | RegExp
  to: string
  file?: string
  paths?: true
}

/** The lines of the iOS starter's `Package.swift` that name Polymorph by its path. */
export const SWIFT_BY_PATH = [
  '    // Polymorph, by its path in the repository this directory is in. An app that',
  '    // `polymorph init` writes names the release by URL here instead.',
  '    .package(name: "polymorph", path: "../../.."),',
  '',
].join('\n')

/** The lines an iOS app names Polymorph with: by URL, from the release. */
export const swiftByUrl = (version: string): string =>
  [
    '    // Polymorph, by URL, at the release of the command line that wrote this app or a later one.',
    `    .package(url: "${SWIFT_PACKAGE_URL}", from: "${version}"),`,
    '',
  ].join('\n')

/** A starter's README from its last section on: the starter in this repository. */
export const IN_THIS_REPOSITORY = /\n## In this repository\n[\s\S]*$/

/** The end of the Android starter's `settings.gradle.kts`: the library build in its place. */
export const INCLUDED_BUILD = /\n\/\/ Where Polymorph comes from\.[\s\S]*$/

/** The line of the Android starter's `app/build.gradle.kts` that names the release. */
export const RELEASE_LINE = /val polymorph = "v[^"]*"/

/** The starter's name, and the identifier it uses for every identifier an app has. */
export const STARTER_NAME = 'Starter'
export const STARTER_ID = 'dev.polymorph.starter'

const readmeSection: Rewrite = {
  what: 'its README’s section on the starter in this repository',
  file: 'README.md',
  from: IN_THIS_REPOSITORY,
  to: '',
}

/** What an iOS app changes in the starter, in order. */
export function iosRewrites(names: NativeNames, version: string): Rewrite[] {
  return [
    {
      what: 'Polymorph by its path',
      file: 'Package.swift',
      from: SWIFT_BY_PATH,
      to: swiftByUrl(version),
    },
    readmeSection,
    { what: 'the bundle identifier', from: STARTER_ID, to: names.id },
    { what: 'the app’s name', from: STARTER_NAME, to: names.name, paths: true },
  ]
}

/** What an Android app changes in the starter, in order. */
export function androidRewrites(names: NativeNames, version: string): Rewrite[] {
  const kotlinPackage = names.package ?? names.id
  return [
    {
      what: 'the library build in place of the release',
      file: 'settings.gradle.kts',
      from: INCLUDED_BUILD,
      to: '',
    },
    {
      what: 'the Gradle project’s name',
      file: 'settings.gradle.kts',
      from: 'rootProject.name = "starter"',
      to: `rootProject.name = "${names.name}"`,
    },
    {
      what: 'the release',
      file: 'app/build.gradle.kts',
      from: RELEASE_LINE,
      to: `val polymorph = "v${version}"`,
    },
    {
      what: 'the application id',
      file: 'app/build.gradle.kts',
      from: `applicationId = "${STARTER_ID}"`,
      to: `applicationId = "${names.id}"`,
    },
    {
      // The activity is named by the application id, then its class, which is in the package.
      what: 'the activity a launch names',
      from: `${STARTER_ID}/.MainActivity`,
      to:
        kotlinPackage === names.id
          ? `${names.id}/.MainActivity`
          : `${names.id}/${kotlinPackage}.MainActivity`,
    },
    readmeSection,
    { what: 'the Kotlin package', from: STARTER_ID, to: kotlinPackage },
    {
      what: 'the Kotlin package’s directories',
      from: STARTER_ID.replaceAll('.', '/'),
      to: kotlinPackage.replaceAll('.', '/'),
      paths: true,
    },
    { what: 'the app’s name', from: STARTER_NAME, to: names.name },
  ]
}

/** How many times `text` holds `from`. */
function occurrences(text: string, from: string | RegExp): number {
  if (typeof from === 'string') return text.split(from).length - 1
  return [...text.matchAll(new RegExp(from.source, `${from.flags.replace('g', '')}g`))].length
}

/** `text` with every `from` in it replaced by `to`, taken as it is written. */
function replaced(text: string, from: string | RegExp, to: string): string {
  if (typeof from === 'string') return text.split(from).join(to)
  return text.replace(new RegExp(from.source, `${from.flags.replace('g', '')}g`), () => to)
}

/** One file of a written app. */
export interface NativeStep {
  path: string
  contents: Buffer
  executable: boolean
}

/**
 * The starter's files with the rewrites made, in order. A binary file is
 * copied as it is. Refuses a starter that does not hold what a rewrite changes
 * as often as the rewrite says.
 */
export function rewriteStarter(
  platform: NativePlatform,
  files: readonly StarterFile[],
  rewrites: readonly Rewrite[],
): NativeStep[] {
  let current = files.map((file) => ({
    path: file.path,
    text: textOf(file.contents),
    contents: file.contents,
    executable: file.executable,
  }))
  for (const rewrite of rewrites) {
    let found = 0
    current = current.map((file) => {
      if (rewrite.file !== undefined && file.path !== rewrite.file) return file
      let path = file.path
      if (rewrite.paths === true) {
        found += occurrences(path, rewrite.from)
        path = replaced(path, rewrite.from, rewrite.to)
      }
      if (file.text === null) return { ...file, path }
      found += occurrences(file.text, rewrite.from)
      return { ...file, path, text: replaced(file.text, rewrite.from, rewrite.to) }
    })
    if (rewrite.file === undefined ? found === 0 : found !== 1) {
      const where = rewrite.file === undefined ? '' : ` in ${rewrite.file}`
      throw new InitError(
        `polymorph init: the ${PLATFORM_NAMES[platform]} starter holds ${rewrite.what}${where} ` +
          `${found} times where init changes it ${rewrite.file === undefined ? 'at least once' : 'once'}, ` +
          'so nothing was written. The starter and init change together.',
      )
    }
  }
  return current
    .map((file) => ({
      path: file.path,
      contents: file.text === null ? file.contents : Buffer.from(file.text, 'utf8'),
      executable: file.executable,
    }))
    .sort((a, b) => a.path.localeCompare(b.path))
}

/* -------------------------------------------------------------------------- */
/* The plan                                                                   */
/* -------------------------------------------------------------------------- */

export interface NativePlan {
  platform: NativePlatform
  names: NativeNames
  /** The release the app names Polymorph at: this command line's. */
  version: string
  /** Where the app takes Polymorph from, as a person reads it. */
  polymorph: string
  steps: NativeStep[]
}

/**
 * Everything a native `init` writes, in order, as data: the starter's files,
 * read before, with the rewrites made. Pure, so `--dry-run` and a test see the
 * whole app without a directory.
 */
export function planNativeInit(
  registry: Registry,
  starter: readonly StarterFile[],
  options: {
    platform: NativePlatform
    dir: string
    name?: string
    id?: string
    package?: string
    /** Every Swift module the Mac's SDKs ship, or `null` where there is no Xcode. */
    apple?: ReadonlySet<string> | null
  },
): NativePlan {
  const { platform } = options
  const names = nativeNames(
    platform,
    options.dir,
    {
      ...(options.name === undefined ? {} : { name: options.name }),
      ...(options.id === undefined ? {} : { id: options.id }),
      ...(options.package === undefined ? {} : { package: options.package }),
    },
    options.apple ?? null,
  )
  const version = registry.version
  const rewrites =
    platform === 'ios' ? iosRewrites(names, version) : androidRewrites(names, version)
  return {
    platform,
    names,
    version,
    polymorph:
      platform === 'ios'
        ? `${SWIFT_PACKAGE_URL} from ${version}`
        : `${JITPACK_GROUP}:ui:v${version} (JitPack)`,
    steps: rewriteStarter(platform, starter, rewrites),
  }
}

/** Carries out a native plan in `dir`, reporting each file as it lands. */
export function writeNative(dir: string, plan: NativePlan, out: (line: string) => void): void {
  for (const step of plan.steps) {
    const target = resolve(dir, step.path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, step.contents)
    if (step.executable) chmodSync(target, 0o755)
    out(row('wrote', step.path))
  }
}

/* -------------------------------------------------------------------------- */
/* The command                                                                */
/* -------------------------------------------------------------------------- */

export interface NativeFlags {
  name?: string
  id?: string
  package?: string
  dryRun: boolean
}

/**
 * `polymorph init <dir> --platform ios|android`, after `init.ts` has read the
 * flags and refused a directory that cannot hold an app. `apple` is the SDKs'
 * modules, read here when omitted.
 */
export function initNative(
  cli: {
    source: string
    registry: Registry
    out: (line: string) => void
    origin?: 'checkout' | 'published'
  },
  given: string,
  dir: string,
  platform: NativePlatform,
  flags: NativeFlags,
  apple: ReadonlySet<string> | null = platform === 'ios' ? appleModules() : null,
): { code: number } {
  const plan = planNativeInit(cli.registry, readStarter(cli.source, platform), {
    platform,
    dir,
    ...(flags.name === undefined ? {} : { name: flags.name }),
    ...(flags.id === undefined ? {} : { id: flags.id }),
    ...(flags.package === undefined ? {} : { package: flags.package }),
    apple,
  })
  const { names } = plan

  cli.out(`polymorph ${cli.registry.version} → ${given}`)
  cli.out(row('app', `${names.name} (${PLATFORM_NAMES[platform]})`))
  cli.out(row('id', names.id))
  if (names.package !== null) cli.out(row('package', names.package))
  cli.out(row('polymorph', plan.polymorph))

  if (flags.dryRun) {
    for (const step of plan.steps) cli.out(`    ${step.path}`)
    return { code: 0 }
  }

  cli.out('')
  writeNative(dir, plan, cli.out)
  cli.out('')
  if (platform === 'ios') {
    cli.out(
      `Next: open ${names.name}.xcodeproj in Xcode and run the ${names.name} scheme. Xcode ` +
        'fetches Polymorph by URL and asks once to trust the PolymorphLint plugin. The unit test ' +
        'runs on the Mac:',
    )
    cli.out(`  cd ${given} && swift test`)
  } else {
    cli.out(
      `Next: open ${given} in Android Studio, or build it with the Gradle wrapper, with a JDK 17 ` +
        'and an Android SDK named by ANDROID_HOME. JitPack builds a release the first time any ' +
        'app asks for it, which takes some minutes.',
    )
    cli.out(`  cd ${given} && ./gradlew :app:assembleDebug`)
  }
  if (names.placeholderId) {
    cli.out(
      `  ${names.id} is a placeholder that no store takes: write the app with --id and your ` +
        'own identifier before it ships.',
    )
  }
  if ((cli.origin ?? 'checkout') === 'checkout') {
    cli.out(
      `  The app is this checkout’s starter at release ${plan.version}. It builds against that ` +
        `release when the checkout is at the tag v${plan.version}.`,
    )
  }
  return { code: 0 }
}
