import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { iconMirrors, MIRRORED_ICON_ROLES } from './src/icon/mirror'
import { ICON_ROLES } from './src/icon/roles'

/**
 * The roles a right-to-left layout mirrors (`design/components/icon.md`, Direction). The engine
 * writes the list out, so a page that draws an icon does not ship the role data, and this law
 * holds the list to the data and to the spec. It lives at the package root, not in `src/`,
 * because `src/**` is the engine's browser project and this is a node test about files.
 */

const ROOT = resolve(import.meta.dirname, '../..')

const roles = (
  JSON.parse(readFileSync(resolve(ROOT, 'design/icons.json'), 'utf8')) as {
    roles: Record<string, { mirrors?: unknown }>
  }
).roles

describe('the roles a right-to-left layout mirrors', () => {
  it('are the roles design/icons.json marks "mirrors": true, and each is a role', () => {
    const marked = Object.entries(roles)
      .filter(([, role]) => role.mirrors === true)
      .map(([name]) => name)
      .sort()
    expect([...MIRRORED_ICON_ROLES]).toEqual(marked)
    for (const role of MIRRORED_ICON_ROLES) expect(ICON_ROLES).toContain(role)
  })

  it('are marked only with true, so a role is either in the list or drawn as it is', () => {
    for (const [name, role] of Object.entries(roles)) {
      if ('mirrors' in role) expect(role.mirrors, name).toBe(true)
    }
  })

  it('are the roles iconMirrors answers yes for, and a brand’s own name is not', () => {
    for (const role of ICON_ROLES) {
      expect(iconMirrors(role), role).toBe(
        (MIRRORED_ICON_ROLES as readonly string[]).includes(role),
      )
    }
    expect(iconMirrors('damson')).toBe(false)
  })

  it('are the roles the Icon spec lists', () => {
    const spec = readFileSync(resolve(ROOT, 'design/components/icon.md'), 'utf8')
    const block = /<!-- mirrored-roles -->([\s\S]*?)<!-- \/mirrored-roles -->/.exec(spec)?.[1]
    expect(block, 'the spec marks its list with <!-- mirrored-roles -->').toBeDefined()
    const listed = [...(block ?? '').matchAll(/`([a-z-]+)`/g)].map((match) => match[1])
    expect(listed).toEqual([...MIRRORED_ICON_ROLES])
  })
})
