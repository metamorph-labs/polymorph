import { getByRole } from '@testing-library/dom'
import { page, userEvent } from 'vitest/browser'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { TOOLTIP_DELAY_MS } from '@polymorph/engine'
import { installTestTheme } from '@polymorph/engine/testing'

import { harness } from './harness'
import type { MountAdapter } from './run'

/**
 * The law for the actions in AppShell's topbar on a phone
 * (`design/archetypes/app-shell.md`, The title and the frame's bars), which
 * every web shell's AppShell test calls with its own adapter. In a window
 * narrower than `30rem` a Button or a SplitButton in the topbar that draws an
 * icon beside its label draws its icon alone, square, keeps its label as its
 * name and shows it as its name tip, so the row stays one row; a Button with no
 * icon keeps its label. Above the line every label shows and no labelled
 * Button shows a tip. A contract statement reads names and attributes, and not
 * a box or a hover (`docs/conformance.md`), so the law reads them here.
 *
 * The topbar asks and Button's recipe answers (`button.module.css`), the same
 * files in every shell. What a shell adds is the attribute the recipe keys on
 * and the name tip's call, and a shell that left either out fails here.
 */

const ENTRY = 'actions in the topbar — on a phone a labelled action draws its icon alone'

/** A phone's window, below the phone register's line (30rem), and a wide one. */
const PHONE = 375
const WIDE = 1280

export interface AppShellFoldLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

const box = (element: Element) => element.getBoundingClientRect()

/** The page's one name tip bubble, while a tip shows. */
const tip = () => document.querySelector<HTMLElement>('body > [popover]')

/** The element inside `control` whose own text is `words`: the label a Button draws. */
function labelOf(control: HTMLElement, words: string): HTMLElement {
  const found = [...control.querySelectorAll<HTMLElement>('*')].find(
    (element) => element.textContent === words && element.children.length === 0,
  )
  if (found === undefined) throw new Error(`no element in the control holds “${words}”`)
  return found
}

/** Moves the real pointer to the window's bottom-left corner, where no entry reaches. */
async function restPointer(): Promise<void> {
  const element = document.createElement('div')
  element.style.cssText = 'position: fixed; left: 0; bottom: 0; width: 8px; height: 8px'
  document.body.append(element)
  await userEvent.hover(element, { force: true })
  element.remove()
}

/** Waits out the hover delay and a margin, on the real clock. */
const hoverDelay = () => new Promise((resolve) => setTimeout(resolve, TOOLTIP_DELAY_MS + 250))

export function appShellFoldLaw({ shell, adapter }: AppShellFoldLaw): void {
  describe(`${shell} AppShell — the topbar's actions on a phone`, () => {
    beforeAll(installTestTheme)

    let unmount: (() => void) | undefined

    beforeEach(async () => {
      await page.viewport(PHONE, 740)
    })

    afterEach(async () => {
      await restPointer()
      unmount?.()
      unmount = undefined
      await page.viewport(WIDE, 800)
    })

    async function draw(): Promise<HTMLElement> {
      const mounted = await adapter.mount('AppShell', { state: ENTRY })
      unmount = mounted.unmount
      const header = mounted.root.querySelector<HTMLElement>('[data-member="app-shell"] header')
      expect(header, 'the entry draws an AppShell with a topbar').not.toBeNull()
      return header as HTMLElement
    }

    const button = (header: HTMLElement, name: string) =>
      getByRole(header, 'button', { name }) as HTMLButtonElement

    it('draws a labelled action with an icon as its icon alone, square, and keeps its name', async () => {
      const header = await draw()
      for (const name of ['Import', 'New ticket']) {
        const control = button(header, name)
        const label = labelOf(control, name)
        await vi.waitFor(() => expect(box(label).width, name).toBeLessThanOrEqual(1))
        expect(box(control).width, name).toBeCloseTo(box(control).height, 0)
        // The label is still in the button, so it is the name a reader hears and an agent reads.
        expect(harness.nameOf(control)).toBe(name)
      }
    })

    it('keeps the label of a Button with no icon, and the row is one row', async () => {
      const header = await draw()
      const exported = button(header, 'Export')
      await vi.waitFor(() =>
        expect(box(labelOf(button(header, 'Import'), 'Import')).width).toBeLessThanOrEqual(1),
      )
      expect(box(labelOf(exported, 'Export')).width).toBeGreaterThan(1)
      expect(box(exported).width).toBeGreaterThan(box(exported).height)

      // Every control in the bar, the menu button included, on one line.
      const controls = [...header.querySelectorAll<HTMLElement>('button')].filter(
        (control) => box(control).width > 0,
      )
      expect(controls.length).toBeGreaterThanOrEqual(5)
      const middle = (element: Element) => box(element).top + box(element).height / 2
      const first = middle(controls[0] as HTMLElement)
      for (const control of controls) {
        expect(Math.abs(middle(control) - first), harness.nameOf(control)).toBeLessThanOrEqual(1)
      }
    })

    it('shows a folded label as its name tip on hover, and none for a label it draws', async () => {
      const header = await draw()
      const imported = button(header, 'Import')
      await vi.waitFor(() => expect(box(labelOf(imported, 'Import')).width).toBeLessThanOrEqual(1))
      await userEvent.hover(imported)
      await vi.waitFor(() => expect(tip()?.textContent).toBe('Import'), {
        timeout: TOOLTIP_DELAY_MS * 4,
      })
      expect(tip()?.getAttribute('aria-hidden')).toBe('true')
      await restPointer()
      expect(tip()).toBeNull()

      await userEvent.hover(button(header, 'Export'))
      await hoverDelay()
      expect(tip()).toBeNull()
    })

    it('draws every label at a wide window, and shows no tip for one', async () => {
      const header = await draw()
      await page.viewport(WIDE, 800)
      for (const name of ['Import', 'New ticket', 'Export']) {
        const control = button(header, name)
        await vi.waitFor(() => expect(box(labelOf(control, name)).width, name).toBeGreaterThan(1))
        expect(box(control).width, name).toBeGreaterThan(box(control).height)
        expect(harness.nameOf(control)).toBe(name)
      }
      await userEvent.hover(button(header, 'Import'))
      await hoverDelay()
      expect(tip()).toBeNull()
    })
  })
}
