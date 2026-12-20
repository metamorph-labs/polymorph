import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

describe('the layout primitives make app CSS unnecessary', () => {
  /**
   * Checks that the workbench overview page is composed entirely of vocabulary primitives: no
   * stylesheet import, no `style` prop, no `className`. It is in the harness, so no lint rule
   * applies to it, which is why this test asserts it.
   */
  const source = readFileSync(resolve(import.meta.dirname, 'HomePage.tsx'), 'utf8')

  it('imports no stylesheet', () => {
    expect(source).not.toMatch(/\.css['"]/)
  })

  it('sets no style or className', () => {
    expect(source).not.toMatch(/\bstyle=/)
    expect(source).not.toMatch(/\bclassName=/)
  })

  it('gets its spacing from the primitives', () => {
    expect(source).toMatch(/from '@polymorph\/react-ui'/)
    expect(source).toMatch(/<Stack/)
    expect(source).toMatch(/gap=\{\d\}/)
  })
})
