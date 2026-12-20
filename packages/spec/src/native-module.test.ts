import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { NATIVE_MODULES, nativeModule } from './native-module'
import { readNativePackage } from './native-package'
import type { NativePlatform } from './validate'

/**
 * The freshness law of the member packages as data (`./native/`): each module is what
 * `pnpm native:contracts` writes from the generated contract and member list in the checkout, so
 * a page emits against the same package the command line reads from disk.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const PLATFORMS: NativePlatform[] = ['ios', 'android']

describe('the member packages as data', () => {
  for (const platform of PLATFORMS) {
    it(`${platform}: is what \`pnpm native:contracts\` writes from the checkout`, () => {
      const written = readFileSync(resolve(ROOT, NATIVE_MODULES[platform]), 'utf8')
      expect(
        written === nativeModule(readNativePackage(ROOT, platform)),
        'run `pnpm native:contracts`',
      ).toBe(true)
    })

    it(`${platform}: holds the package a checkout reads`, async () => {
      const loaded = (await import(`./native/${platform}.gen.ts`)) as {
        NATIVE_PACKAGE: unknown
      }
      expect(loaded.NATIVE_PACKAGE).toEqual(readNativePackage(ROOT, platform))
    })
  }
})
