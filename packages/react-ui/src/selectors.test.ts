import { describe, expect, it } from 'vitest'

import iconCss from '@polymorph/react/icon.module.css?raw'
import { gallerySlug } from '@polymorph/react'
import { GALLERIES } from './galleries'

/**
 * The `requiredSelectors` law: each states fixture's `requiredSelectors`,
 * checked against source.
 *
 * No prop reaches hover, focus and active, so a fixture cannot render them. The
 * only way to know a component styles them is to read what it ships. The law
 * covers the whole vocabulary: every member in `GALLERIES` is mapped to its
 * stylesheet below, and a member whose stylesheet is missing fails.
 *
 * The closure follows `composes`, because a component that composes the focus
 * convention has `:focus-visible`. Requiring it to restate the rule would
 * defeat the convention, which is one focus ring defined once in
 * `conventions/focus.module.css`.
 */

/** The key of the icon's sheet, which `@polymorph/react` ships rather than the recipes. */
const ICON_SHEET = 'icon/icon.module.css'

/**
 * Every recipe, by its path under `packages/recipes/src`, and the icon's sheet. Read by a glob,
 * so a new recipe is checked without an entry here. Two recipes may share a file name in
 * different tiers (`conventions/code.module.css`, `structure/code.module.css`), so the key is
 * the path, and `composes` is followed by the path it names.
 */
const SOURCES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(
      import.meta.glob<string>('../../recipes/src/**/*.module.css', {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
    ).map(([path, source]) => [path.replace('../../recipes/src/', ''), source]),
  ),
  [ICON_SHEET]: iconCss,
}

/**
 * The members that read a sheet not named after them, each with the sheet's name. The layout
 * primitives share one stylesheet by design. ConfirmDialog is a Dialog with a preset footer and
 * adds no CSS of its own. ModeSwitch is a SegmentedControl with preset segments, and adds none
 * either.
 */
const SHARED: Record<string, string> = {
  Stack: 'layout',
  Inline: 'layout',
  Grid: 'layout',
  ConfirmDialog: 'dialog',
  ModeSwitch: 'segmented-control',
}

/**
 * The member's recipe: the one sheet, outside the conventions, named after its route slug or
 * the sheet it shares. `null` when there is none or more than one, which the law below reports.
 */
function stylesheet(component: string): string | null {
  if (component === 'Icon') return ICON_SHEET
  const name = `${SHARED[component] ?? gallerySlug(component)}.module.css`
  const found = Object.keys(SOURCES).filter(
    (path) => !path.startsWith('conventions/') && (path === name || path.endsWith(`/${name}`)),
  )
  return found.length === 1 ? (found[0] as string) : null
}

const STYLESHEET: Record<string, string | null> = Object.fromEntries(
  GALLERIES.map((states) => [states.component, stylesheet(states.component)]),
)

const COMPOSES = /composes:\s*[\w\s]+?\s+from\s+['"]([^'"]+)['"]/g

/** A path under the recipes' root, `..` and `.` resolved, from the sheet that names it. */
function resolveSheet(from: string, specifier: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const part of specifier.split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '.') parts.push(part)
  }
  return parts.join('/')
}

/** A stylesheet plus everything it composes from, transitively. */
function sourceClosure(file: string, seen = new Set<string>()): string {
  if (seen.has(file)) return ''
  seen.add(file)

  const source = SOURCES[file]
  expect(source, `no source for ${file}`).toBeDefined()

  let closure = source ?? ''
  for (const [, specifier] of (source ?? '').matchAll(COMPOSES)) {
    closure += sourceClosure(resolveSheet(file, specifier as string), seen)
  }
  return closure
}

/**
 * An attribute selector's quoting does not change its meaning, and the two
 * sides differ by convention: the specs write `[data-state="open"]` and
 * Prettier writes the stylesheets with single quotes. So both are normalised
 * before comparing; anything stricter would test formatting.
 */
const canonical = (text: string) => text.replace(/['"]/g, '"')

describe('every component in the vocabulary is subject to the check', () => {
  it('finds one stylesheet for every gallery, so no component is skipped by omission', () => {
    // A member's recipe is named after its route slug; a missing one, or a rename that left
    // the slug behind, finds none.
    const unmapped = GALLERIES.map((states) => states.component).filter(
      (component) => STYLESHEET[component] === null,
    )
    expect(unmapped, 'a component with no stylesheet named after it to check').toEqual([])
  })

  it('names a shared sheet only for a member of the vocabulary', () => {
    const members = new Set(GALLERIES.map((states) => states.component))
    expect(Object.keys(SHARED).filter((component) => !members.has(component))).toEqual([])
  })

  it('reads every recipe, conventions included, by its path', () => {
    expect(SOURCES['conventions/focus.module.css']).toContain(':focus-visible')
    expect(SOURCES['conventions/code.module.css']).toBeDefined()
    expect(SOURCES['structure/code.module.css']).toBeDefined()
    expect(STYLESHEET['Code']).toBe('structure/code.module.css')
    expect(STYLESHEET['Stack']).toBe('layout/layout.module.css')
    expect(STYLESHEET['ConfirmDialog']).toBe(STYLESHEET['Dialog'])
  })
})

describe('every required selector is styled somewhere the component composes', () => {
  for (const states of GALLERIES) {
    const component = states.component

    it(`${component} declares a fixture`, () => {
      // An empty `requiredSelectors` is deliberate, not an omission. A static
      // surface (Card, Badge, PageHeader, EmptyState) has no state a prop cannot
      // reach, so there is nothing to check in source.
      expect(states.requiredSelectors, `${component} declares no list at all`).toBeInstanceOf(Array)
    })

    it(`${component} styles every one of them`, () => {
      const sheet = STYLESHEET[component]
      expect(sheet, `${component} has no stylesheet`).not.toBeNull()
      const css = canonical(sourceClosure(sheet as string))
      for (const selector of states.requiredSelectors) {
        expect(css, `${component} never styles \`${selector}\``).toContain(canonical(selector))
      }
    })
  }
})

describe('the check detects faults', () => {
  it('does not find a selector nothing styles', () => {
    expect(sourceClosure('controls/button.module.css')).not.toContain('[data-state="nonsense"]')
  })

  it('reaches through composes rather than requiring a restatement', () => {
    // `:focus-visible` is defined in the focus convention's module, which is
    // the purpose of the convention. Input's sheet is the example because it
    // composes the convention and names no focused state of its own. Button's
    // sheet does name one: a solid fill sets the focus ring's colour hook on
    // its focused state (`conventions/focus.module.css`).
    expect(SOURCES['controls/input.module.css']).not.toContain(':focus-visible')
    expect(sourceClosure('controls/input.module.css')).toContain(':focus-visible')
  })

  it('follows `composes` by the path it names, not by the file name', () => {
    // Code block composes the conventions' `code` class; Code's own sheet has the same file
    // name in another tier, and reaching it instead would check the wrong rules.
    const closure = sourceClosure('structure/code-block.module.css')
    expect(closure).toContain(SOURCES['conventions/code.module.css'])
    expect(closure).not.toContain(SOURCES['structure/code.module.css'])
  })
})
