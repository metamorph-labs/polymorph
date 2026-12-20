import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'
import type { Framework } from '@polymorph/registry/frameworks'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { emitScreen as emitInNode } from './emit'
import {
  ELEMENTS_UNEMITTED,
  emitScreen as emitInPage,
  nativePackage,
  type BrowserEmitTools,
} from './emit-browser'
import { NATIVE_FILES } from './emit-native'
import { readNativePackage } from './native-package'
import { standaloneFormatter } from './prettier-standalone'
import type { ScreenSpec } from './schema'

/**
 * The browser entry writes what the node entry writes.
 *
 * `emit-browser.ts` runs the same emitters as `emit.ts` with the tools a page has: Prettier's
 * standalone build with the plugins `prettier-standalone.ts` names, TypeScript passed in, and each
 * native member package imported as data. This law emits every screen in `design/screens/` for
 * every web framework, and every example app's native screen, through both entries, and requires
 * the same text. A plugin the standalone build lacks shows here as a file formatted otherwise.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const registry = loadRegistry(ROOT)

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as ScreenSpec

const WEB = readdirSync(resolve(ROOT, 'design/screens'))
  .filter((file) => file.endsWith('.json'))
  .map((file) => ({ file, spec: read(resolve(ROOT, 'design/screens', file)) }))

/** Every example app's screens for a platform: `<examples>/<app>/Screens/*.json`. */
function examples(directory: string): { file: string; spec: ScreenSpec }[] {
  return readdirSync(resolve(ROOT, directory), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((app) => {
      const screens = resolve(ROOT, directory, app.name, 'Screens')
      let files: string[]
      try {
        files = readdirSync(screens).filter((file) => file.endsWith('.json'))
      } catch {
        return []
      }
      return files.map((file) => ({
        file: `${app.name}/${file}`,
        spec: read(resolve(screens, file)),
      }))
    })
}

const NATIVE = {
  ios: examples('platforms/ios/Examples').filter(({ spec }) => spec.platform === 'ios'),
  android: examples('platforms/android/examples').filter(({ spec }) => spec.platform === 'android'),
}

const WEB_FRAMEWORKS: Framework[] = ['react', 'vue', 'svelte', 'solid', 'angular']

let tools: BrowserEmitTools | undefined
const pageTools = async (): Promise<BrowserEmitTools> => {
  tools ??= { format: await standaloneFormatter(), typescript: async () => ts }
  return tools
}

describe('the browser entry writes what the node entry writes', () => {
  it('has screens to compare', () => {
    expect(WEB.length).toBeGreaterThan(3)
    expect(NATIVE.ios.length).toBeGreaterThan(3)
    expect(NATIVE.android.length).toBeGreaterThan(3)
  })

  for (const framework of WEB_FRAMEWORKS) {
    it(`for ${framework}, every screen in design/screens`, async () => {
      for (const { file, spec } of WEB) {
        const options = { framework, registry }
        expect(await emitInPage(spec, options, await pageTools()), file).toBe(
          await emitInNode(spec, options),
        )
      }
    }, 60_000)
  }

  for (const platform of ['ios', 'android'] as const) {
    it(`for ${platform}, every example app's screen, against the package it loads as data`, async () => {
      const native = readNativePackage(ROOT, platform)
      for (const { file, spec } of NATIVE[platform]) {
        expect(await emitInPage(spec, {}, await pageTools()), file).toBe(
          await emitInNode(spec, { native }),
        )
      }
    }, 60_000)

    it(`for ${platform}, loads the member package a checkout reads`, async () => {
      expect((await nativePackage(platform)).contract).toBe(
        readFileSync(resolve(ROOT, NATIVE_FILES[platform].contract), 'utf8'),
      )
    })
  }

  it('formats with the Prettier options a page passes as node formats with the config beside a file', async () => {
    const prettier = JSON.parse(readFileSync(resolve(ROOT, '.prettierrc.json'), 'utf8')) as object
    const page = { ...(await pageTools()), prettier }
    for (const { file, spec } of WEB) {
      for (const framework of WEB_FRAMEWORKS) {
        const filepath = resolve(ROOT, 'design/screens', `${spec.name}.tsx`)
        expect(await emitInPage(spec, { framework, registry }, page), `${framework}: ${file}`).toBe(
          await emitInNode(spec, { framework, registry, filepath }),
        )
      }
    }
  }, 60_000)

  it('refuses the elements as the node entry does', async () => {
    const [first] = WEB
    if (first === undefined) throw new Error('no screen in design/screens')
    await expect(
      emitInPage(first.spec, { framework: 'elements', registry }, await pageTools()),
    ).rejects.toThrow(ELEMENTS_UNEMITTED)
  })

  it('asks for TypeScript only for a screen whose input types it reads', async () => {
    const asked: string[] = []
    const counting: BrowserEmitTools = {
      format: (await pageTools()).format,
      typescript: async () => {
        asked.push('typescript')
        return ts
      },
    }
    const noInputs = WEB.find(({ spec }) => spec.inputs.length === 0)?.spec ?? {
      ...(WEB[0]?.spec as ScreenSpec),
      inputs: [],
      root: { component: 'Button', props: { label: 'Save' } },
    }
    for (const framework of WEB_FRAMEWORKS) {
      await emitInPage(noInputs, { framework, registry }, counting)
    }
    const withInputs = WEB.find(({ spec }) => spec.inputs.length > 0)?.spec as ScreenSpec
    for (const framework of ['react', 'vue', 'svelte', 'solid'] as const) {
      await emitInPage(withInputs, { framework, registry }, counting)
    }
    expect(asked).toEqual([])
    await emitInPage(withInputs, { framework: 'angular', registry }, counting)
    expect(asked).toEqual(['typescript'])
  })
})
