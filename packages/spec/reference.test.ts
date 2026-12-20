import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { loadRegistry } from '@polymorph/registry'
import { describe, expect, it } from 'vitest'

import { readNativePackage } from './src/native-package'
import { REFERENCE_PATH, renderReference } from './src/reference'

/**
 * The screen spec's reference is computed from the format: the fields from
 * the schema, the input types from the native type table, the refusals from
 * the check and the emitter run on probe documents. A change to any of them
 * changes the page, so the page held in `docs/` must be what they say now.
 */

const ROOT = resolve(import.meta.dirname, '../..')

describe('the screen spec reference', () => {
  it('is what the format says now (`pnpm spec:reference`)', async () => {
    const text = await renderReference({
      registry: loadRegistry(ROOT),
      ios: readNativePackage(ROOT, 'ios'),
      android: readNativePackage(ROOT, 'android'),
    })
    expect(
      readFileSync(resolve(ROOT, REFERENCE_PATH), 'utf8') === text,
      'run `pnpm spec:reference`',
    ).toBe(true)
  }, 60_000)
})
