/**
 * @vitest-environment jsdom
 *
 * The screen page's drawing law (`draw.tsx`). Studio's frame and the MCP tool `render_screen` draw
 * a spec with these options. Every shipped screen spec draws with no fault in its place, and a node
 * that cannot be drawn shows its fault where it would be, so the drawing holds every element the
 * document does. The file requests a DOM in its docblock because it reads React's output, which
 * jsdom can show. The renderer's own browser tests (`packages/react/src/screen/screen.test.tsx`)
 * draw every shipped spec with every member in Chromium.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { ScreenDrawing } from '@polymorph/react/screen'
import { TooltipProvider } from '@polymorph/react-ui'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen } from '@polymorph/screen/walk'
import type { ScreenSpec, SpecElement } from '@polymorph/spec/schema'
import { validateSpec } from '@polymorph/spec/validate'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { REGISTRY } from '../registry'
import { drawFault, EVERY_MEMBER, MEMBERS, resolveComponent } from './draw'
import { expandScreen } from './expand'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  // jsdom provides neither, and the vocabulary's phone-layout hooks call both. They are stubbed
  // here rather than guarded in the members, because a browser always has them.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

let root: Root | null = null
let container: HTMLElement | null = null

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
})

/** A document drawn as the screen page draws it, and the element it is drawn in. */
function draw(document: unknown): HTMLElement {
  const screen = createScreen({
    document,
    vocabulary: VOCABULARY,
    fill: 'sample',
    members: EVERY_MEMBER,
  })
  container = window.document.createElement('div')
  window.document.body.append(container)
  root = createRoot(container)
  act(() =>
    root?.render(
      <TooltipProvider>
        <ScreenDrawing screen={screen} members={MEMBERS} faults="inline" renderFault={drawFault} />
      </TooltipProvider>,
    ),
  )
  return container
}

/** One element drawn as the root of a document. */
const drawElement = (element: SpecElement) =>
  draw({
    spec: 'polymorph-screen/1',
    name: 'Probe',
    purpose: 'A probe.',
    inputs: [],
    root: element,
  } satisfies ScreenSpec)

const SCREENS_DIR = resolve(import.meta.dirname, '../../../../design/screens')
const shipped = readdirSync(SCREENS_DIR)
  .filter((file) => file.endsWith('.json'))
  .map((file) => ({
    file,
    spec: JSON.parse(readFileSync(join(SCREENS_DIR, file), 'utf8')) as Record<string, unknown>,
  }))

describe('every shipped screen spec draws', () => {
  it('finds at least three shipped screen specs', () => {
    expect(shipped.length).toBeGreaterThanOrEqual(3)
  })

  for (const { file, spec } of shipped) {
    it(file, () => {
      // The document must be lawful first, because the page only draws and does not check.
      expect(validateSpec(REGISTRY, spec).faults).toEqual([])
      // Studio's frame expands each list and each condition before the walk, which draws
      // neither (`expand.ts`).
      const drawn = draw(expandScreen(spec, {}))
      expect(drawn.firstElementChild, `${file} drew nothing`).not.toBeNull()
      expect(drawn.textContent).not.toContain('[object Object]')
      // "Draws without throwing" alone would also pass for a page of fault chips, so a lawful
      // shipped screen draws none.
      expect(drawn.textContent, `${file} has fault chips`).not.toContain('could not render')
      expect(drawn.textContent).not.toContain('unknown member')
      expect(drawn.textContent).not.toContain('not renderable')
      expect(drawn.textContent).not.toContain('not a node')
    })
  }
})

describe('the page shows what it cannot draw', () => {
  it('draws an unknown member as a visible fault', () => {
    const drawn = drawElement({ component: 'GhostPanel' })
    expect(drawn.textContent).toContain('unknown member')
    expect(drawn.textContent).toContain('GhostPanel')
  })

  it('resolves compound parts by property access, as the validator does', () => {
    expect(resolveComponent('SettingsRow.Group')).not.toBeNull()
    expect(resolveComponent('Table.Row')).not.toBeNull()
    expect(resolveComponent('SettingsRow.Ghost')).toBeNull()
  })

  it('draws a structured value in a child position as a fault, with its address', () => {
    // `$object` is a prop form. Skipping it in a child position would draw a tree that differs
    // from the document.
    const drawn = drawElement({
      component: 'Card',
      children: [{ $object: { label: 'a column, misplaced' } }],
    })
    expect(drawn.textContent).toContain('not a node')
    expect(drawn.textContent).toContain('$.children[0]')
  })

  it('draws a node that throws as one fault chip, and draws its siblings', () => {
    // Columns that are not a list are a state a live edit passes through. Every required prop has
    // a value, so the table is drawn, and it throws.
    const drawn = drawElement({
      component: 'Stack',
      props: { gap: 4 },
      children: [
        {
          component: 'DataTable',
          props: {
            label: 'broken on purpose',
            data: [{ $object: { id: 'a' } }],
            columns: 'not a list',
            emptyState: { $object: { title: 'None' } },
          },
        },
        { component: 'Badge', children: ['still here'] },
      ],
    })
    expect(drawn.textContent).toContain('could not render')
    expect(drawn.textContent).toContain('still here')
  })

  it('draws an element with a required prop left out as one fault chip', () => {
    const drawn = drawElement({
      component: 'Stack',
      props: { gap: 4 },
      children: [
        { component: 'DataTable', props: { label: 'missing its columns' } },
        { component: 'Badge', children: ['still here'] },
      ],
    })
    expect(drawn.textContent).toContain('not renderable')
    expect(drawn.textContent).toContain('still here')
  })
})
