import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { DEMOS } from './demos'

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))

/** The apps that are not demos: this site, and the workbench that develops the members. */
const NOT_DEMOS = ['docs', 'workbench']

describe('the landing page’s demo list', () => {
  it('names every demo app, and only apps that exist', () => {
    // The gallery's heading counts this list, so an app left out or a stale entry makes the
    // page state a wrong number.
    const apps = readdirSync(`${ROOT}apps`, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !NOT_DEMOS.includes(entry.name))
      .filter((entry) => existsSync(`${ROOT}apps/${entry.name}/theme.config.ts`))
      .map((entry) => entry.name)
    expect(DEMOS.map((demo) => demo.app).sort()).toEqual(apps.sort())
  })

  it.each(DEMOS)('$name wears the system its app opens in, and that system’s palette', (demo) => {
    const config = readFileSync(`${ROOT}apps/${demo.app}/theme.config.ts`, 'utf8')
    expect(config).toContain(`defaultSystem: '${demo.system}'`)
    const system = JSON.parse(
      readFileSync(`${ROOT}design/systems/${demo.system}.json`, 'utf8'),
    ) as { defaultPalette: string }
    expect(demo.palette).toBe(system.defaultPalette)
  })

  it.each(DEMOS)('$name has its picture', (demo) => {
    expect(existsSync(`${ROOT}apps/docs/public${demo.image}`)).toBe(true)
  })
})
