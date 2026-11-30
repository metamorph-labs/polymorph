#!/usr/bin/env node
import console from 'node:console'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import process from 'node:process'

import { createJiti } from 'jiti'

/**
 * `pnpm emit:examples` writes every example's emitted screens from their specs;
 * `pnpm emit:examples --check` writes nothing and exits non-zero, naming each
 * emitted file that differs from what the emitter writes.
 *
 * An example is an app's own code around screens the emitter wrote. Which
 * examples there are, and which file each spec is emitted to, is read from the
 * tree by one convention, so an example added later is held without a list to
 * edit:
 *
 * - An example is a directory `platforms/<platform>/Examples/<name>/`,
 *   `platforms/<platform>/examples/<name>/`, a platform's starter app
 *   (`platforms/<platform>/starter/`, or `Starter/`) or `apps/<name>/` that
 *   keeps its specs in a `Screens/` or `screens/` directory of its own, one
 *   `.json` file each.
 * - A spec's emitted file is the one file in the example that carries the
 *   emitter's marker (`EMITTED_MARKER`) and declares the spec's screen:
 *   `struct <Stem>Model` in Swift, `data class <Stem>Model(` in Kotlin, and
 *   `interface <Name>Props` for a web framework, whose file's extension and
 *   imports say which (`.vue`, `.svelte`, `.ts` for Angular, `.tsx` for React,
 *   or for Solid when it imports `@polymorph/solid-ui`). The emitter writes each
 *   of these into every file, so a file emitted once is found again wherever
 *   the app keeps it.
 * - A spec with no emitted file in its example is one the app keeps to read
 *   and has not emitted. The check names it and does not hold it. Emitting it
 *   once (`pnpm emit <spec> <file>`) puts it under the check.
 *
 * It validates each spec first, against the platform's member package for a
 * native one and the framework's vocabulary for a web one, as `pnpm emit`
 * does, and writes nothing for an unlawful spec. The emitters' tests
 * (`packages/spec/src/emit-swift.test.ts`, `emit-kotlin.test.ts`) hold Relay's
 * emitted screens to the same output.
 */

const ROOT = resolve(import.meta.dirname, '..')

/** Directories an emitted file is never in: installs, builds and renders. */
const SKIPPED = new Set([
  'node_modules',
  'build',
  '.build',
  '.gradle',
  'dist',
  '.snapshots',
  'DerivedData',
  '.kotlin',
])

/** The files a screen is emitted to. */
const EMITTED = /\.(swift|kt|tsx|vue|svelte|ts)$/

/** The examples the convention names, each with the directory that holds its specs. */
function examples() {
  const children = (path) =>
    existsSync(path)
      ? readdirSync(path, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(path, entry.name))
      : []
  const named = (path, name) => path.split('/').at(-1)?.toLowerCase() === name
  const found = [
    // `Examples` on iOS, `examples` on Android: the directory's own spelling, read from the disk.
    ...children(join(ROOT, 'platforms')).flatMap((platform) => [
      ...children(platform)
        .filter((holder) => named(holder, 'examples'))
        .flatMap(children),
      ...children(platform).filter((holder) => named(holder, 'starter')),
    ]),
    ...children(join(ROOT, 'apps')),
  ]
  return found.flatMap((example) => {
    const screens = children(example).find((path) =>
      ['Screens', 'screens'].includes(path.split('/').at(-1) ?? ''),
    )
    return screens === undefined ? [] : [{ example, screens }]
  })
}

/** Every file under `directory` an emitted screen could be, outside the skipped directories. */
function candidates(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return SKIPPED.has(entry.name) ? [] : candidates(path)
    return EMITTED.test(entry.name) ? [path] : []
  })
}

const jiti = createJiti(import.meta.url)
const { buildRegistry } = await jiti.import(resolve(ROOT, 'packages/registry/src/build.ts'))
const { EMITTED_MARKER, emitCheckedScreen, readNativePackage, validateSpec } = await jiti.import(
  resolve(ROOT, 'packages/spec/src/index.ts'),
)

/** What a file declares for a spec, by the spec's platform. */
function declares(spec, text) {
  const stem = spec.name.replace(/(View|Screen)$/, '')
  if (spec.platform === 'ios') return text.includes(`\nstruct ${stem}Model {`)
  if (spec.platform === 'android') return text.includes(`\ndata class ${stem}Model(`)
  return text.includes(`\nexport interface ${spec.name}Props`)
}

/** The web framework an emitted file is written in. */
function frameworkOf(path, text) {
  if (path.endsWith('.vue')) return 'vue'
  if (path.endsWith('.svelte')) return 'svelte'
  if (path.endsWith('.ts')) return 'angular'
  return text.includes("from '@polymorph/solid-ui'") ? 'solid' : 'react'
}

const check = process.argv.includes('--check')
const registry = buildRegistry(ROOT)
const stale = []
const unemitted = []
let held = 0
let failed = false

for (const { example, screens } of examples()) {
  const emitted = candidates(example)
    .map((path) => ({ path, text: readFileSync(path, 'utf8') }))
    .filter(({ text }) => text.includes(EMITTED_MARKER))
  for (const name of readdirSync(screens)
    .filter((file) => file.endsWith('.json'))
    .sort()) {
    const specPath = join(screens, name)
    const shown = relative(ROOT, specPath)
    const spec = JSON.parse(readFileSync(specPath, 'utf8'))
    const files = emitted.filter(({ text }) => declares(spec, text))
    if (files.length === 0) {
      unemitted.push(shown)
      continue
    }
    if (files.length > 1) {
      console.error(
        `${shown} is emitted to more than one file — keep one:\n${files.map(({ path }) => `  ${relative(ROOT, path)}`).join('\n')}`,
      )
      failed = true
      continue
    }
    held += 1
    const [{ path: target, text: current }] = files
    const native =
      spec.platform === 'ios' || spec.platform === 'android'
        ? readNativePackage(ROOT, spec.platform)
        : undefined
    const framework = native === undefined ? frameworkOf(target, current) : undefined
    const options = { ...(native ? { native } : { framework }), registry }
    const { ok, faults } = validateSpec(registry, spec, options)
    if (!ok) {
      console.error(`${shown} is not a lawful screen spec:\n`)
      for (const fault of faults) console.error(`  ${fault.path}\n    ${fault.message}`)
      failed = true
      continue
    }
    const { code, fatal, violations } = await emitCheckedScreen(spec, {
      ...options,
      filepath: target,
    })
    if (fatal !== null || violations.length > 0) {
      console.error(
        `${shown} does not emit: ${fatal ?? violations.map((v) => v.message).join('; ')}`,
      )
      failed = true
      continue
    }
    if (current === code) continue
    if (check) stale.push(relative(ROOT, target))
    else {
      writeFileSync(target, code)
      console.error(`emit:examples: ${shown} -> ${relative(ROOT, target)}`)
    }
  }
}

console.error(`emit:examples: ${held} emitted screens held to their specs`)
if (unemitted.length > 0) {
  console.error(
    `emit:examples: specs no example has emitted, which the check does not hold:\n${unemitted.map((file) => `  ${file}`).join('\n')}`,
  )
}
if (stale.length > 0) {
  console.error(
    `emit:examples: out of date — run \`pnpm emit:examples\`:\n${stale.map((file) => `  ${file}`).join('\n')}`,
  )
}
if (failed || stale.length > 0) process.exit(1)
