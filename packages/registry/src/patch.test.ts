import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { PATCH_KEYS } from '../../rules/src/rules/layout'
import { buildRegistry } from './build'

/**
 * The red rule that refuses a class or a style on a member reads it for what the member's `patch`
 * takes (`polymorph/no-raw-styles`): a layout primitive takes the same keys as its own props
 * (rung 1), and `Card` only through its patch (rung 3). The rule reads no registry, so it keeps
 * the members that take one in a table. This holds the table to the registry: a member that
 * gains a `patch` is read with it, and one that loses it is not.
 */

const registry = buildRegistry(resolve(import.meta.dirname, '../../..'))

describe('the members a patch answers', () => {
  it('are the members whose props include `patch`', () => {
    const patched = registry.components
      .filter((component) => component.props.some((prop) => prop.name === 'patch'))
      .map((component) => component.name)
      .sort()

    expect(Object.keys(PATCH_KEYS).sort()).toEqual(patched)
  })
})
