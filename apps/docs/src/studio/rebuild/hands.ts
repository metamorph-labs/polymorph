import type { Json } from '@polymorph/project'
import { expect, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import type { Run } from './known-gaps'

/**
 * The rebuild law's hands on the page: a press, a toggle, words in a field, a choice in a list or
 * a menu, each made with the pointer in the `mouse` run and with the keys alone in the `keys` run,
 * and what they read of the page to find a control by its name.
 */

/** What `find` finds, once it finds it. */
export function found<T>(find: () => T | null | undefined, what: string): T {
  const thing = find()
  if (thing === null || thing === undefined) throw new Error(`There is no ${what} yet.`)
  return thing
}

/** Waits a frame and a task, so the page has drawn what the last step changed. */
export const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

/**
 * Clicks an element once the last menu or list has left the page and the page has drawn the
 * element in view. In the few milliseconds a closed menu is taken out, Firefox finds what is under
 * the pointer as if the panels were not scrolled, so a click then presses another element. A
 * person's press comes after the menu has gone.
 */
export async function click(element: HTMLElement) {
  const lists = '[role="menu"], [role="listbox"]'
  // An item of a menu is pressed while the menu is open.
  if (element.closest(lists) === null) {
    await vi.waitFor(() => {
      const left = [...document.querySelectorAll(lists)].filter((each) => each.checkVisibility())
      expect(left.map(described)).toEqual([])
    })
  }
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  await settle()
  await settle()
  await userEvent.click(element)
}

/* -------------------------------------------------------------------------- */
/* Focus by the keys                                                          */
/* -------------------------------------------------------------------------- */

const FOCUSABLE =
  'a[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable="true"], [contenteditable="plaintext-only"]'

/** The open modal dialog that holds Tab, if any: the last one drawn. */
export function modal(): HTMLElement | null {
  const open = [
    ...document.querySelectorAll<HTMLElement>(
      'dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"]',
    ),
  ].filter((each) => each.checkVisibility())
  return open.at(-1) ?? null
}

/** The elements Tab stops at, in order, within the open dialog if one is open. */
function tabStops(): HTMLElement[] {
  const scope = modal() ?? document.body
  const radios = new Map<string, HTMLInputElement[]>()
  const stops = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) => {
    if (element.tabIndex < 0) return false
    if ((element as HTMLButtonElement).disabled === true) return false
    if (element.closest('[inert]') !== null) return false
    if (!element.checkVisibility({ checkVisibilityCSS: true })) return false
    if (element instanceof HTMLInputElement && element.type === 'radio' && element.name !== '') {
      const group = radios.get(element.name) ?? []
      group.push(element)
      radios.set(element.name, group)
    }
    return true
  })
  // A group that holds a stop of its own, such as a set of radio buttons whose focus roves, hands
  // focus to it: the two are one stop.
  const grouped = stops.filter(
    (element) =>
      !(element instanceof HTMLButtonElement || element instanceof HTMLInputElement) &&
      stops.some((other) => other !== element && element.contains(other)),
  )
  // Of a group of radio buttons, Tab stops at the checked one, or the first.
  return stops.filter((element) => {
    if (grouped.includes(element)) return false
    if (!(element instanceof HTMLInputElement) || element.type !== 'radio') return true
    const group = radios.get(element.name) ?? [element]
    const checked = group.find((radio) => radio.checked)
    return element === (checked ?? group[0])
  })
}

/** What an element is, for a failure's message. */
export function described(element: Element): string {
  const name =
    element.getAttribute('aria-label') ??
    element.textContent?.trim().slice(0, 40) ??
    element.getAttribute('name') ??
    ''
  return `${element.tagName.toLowerCase()}${element.getAttribute('role') === null ? '' : `[role=${element.getAttribute('role')}]`} “${name}”`
}

/**
 * Moves focus to `target` with Tab or Shift and Tab, as many times as its place in the order asks,
 * in one run of keys. Through the screen's frame, whose stops are its own, it goes one key at a
 * time until focus is out.
 */
export async function tabTo(target: HTMLElement): Promise<void> {
  const trail: string[] = []
  for (let round = 0; round < 400; round += 1) {
    const active = document.activeElement
    trail.push(active === null ? 'nothing' : described(active))
    // A group, such as a set of radio buttons, hands focus to one of its own.
    if (active === target || (active !== null && target.contains(active))) return
    const order = tabStops()
    // The stop is the target, or for a group the one of its own that takes focus, or the group
    // that holds the target and hands focus on.
    const to = order.findIndex(
      (stop) => stop === target || target.contains(stop) || stop.contains(target),
    )
    if (to === -1) {
      throw new Error(
        `${described(target)} is not a stop of Tab: tabindex ${target.tabIndex}, ${target.checkVisibility({ checkVisibilityCSS: true }) ? 'visible' : 'hidden'}, ${target.closest('[inert]') === null ? '' : 'inert, '}${modal() === null ? 'no dialog' : `in ${described(modal() as HTMLElement)}`}, ${order.length} stops`,
      )
    }
    const from = active instanceof HTMLElement ? order.indexOf(active) : -1
    if (active instanceof HTMLIFrameElement) {
      await userEvent.keyboard(to > order.indexOf(active) ? '{Tab}' : '{Shift>}{Tab}{/Shift}')
      continue
    }
    if (from === -1) {
      // Focus is on nothing, or on a stop the order leaves out, such as a scrolling region an
      // engine stops at: one key toward the target, by where the two stand in the page.
      const forward =
        !(active instanceof HTMLElement) ||
        active === document.body ||
        (active.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      await userEvent.keyboard(forward ? '{Tab}' : '{Shift>}{Tab}{/Shift}')
      continue
    }
    const forward = to > from
    const path = forward ? order.slice(from + 1, to + 1) : order.slice(to, from).reverse()
    const frame = path.findIndex((element) => element instanceof HTMLIFrameElement)
    // Focus that did not move last round goes one key at a time.
    const stuck = trail.length > 1 && trail.at(-2) === trail.at(-1)
    const count = stuck ? 1 : frame === -1 ? path.length : frame + 1
    await userEvent.keyboard((forward ? '{Tab}' : '{Shift>}{Tab}{/Shift}').repeat(count))
  }
  throw new Error(
    `Tab never reached ${described(target)}. Focus was last on ${trail.slice(-6).join(', ')}.`,
  )
}

/* -------------------------------------------------------------------------- */
/* The two ways of working                                                     */
/* -------------------------------------------------------------------------- */

/**
 * What a person does with a control: the pointer's way in the `mouse` run, the keys' way in the
 * `keys` run. Words are typed in both: a field is reached by a press or by Tab, then filled.
 */
export class Hands {
  constructor(readonly run: Run) {}

  /** Puts focus on a control: a press, or Tab to it. */
  async reach(element: HTMLElement) {
    if (this.run === 'mouse') await click(element)
    else await tabTo(element)
  }

  /**
   * Presses a button or a row: a click, or Tab to it and Enter. It waits a frame first, so a press
   * right after the last one finds the page drawn.
   */
  async press(element: HTMLElement) {
    await settle()
    if (this.run === 'mouse') {
      await click(element)
      return
    }
    await tabTo(element)
    await userEvent.keyboard('{Enter}')
  }

  /** Turns a switch or a checkbox: a click, or Tab to it and Space. */
  async toggle(element: HTMLElement) {
    if (this.run === 'mouse') {
      await click(element)
      return
    }
    await tabTo(element)
    await userEvent.keyboard(' ')
  }

  /**
   * Writes words in a field, in place of what it holds. A field that takes what is typed only on
   * Enter or on leaving it, as a number field does, is given Enter.
   */
  async write(field: HTMLElement, text: string, commit = false) {
    await this.reach(field)
    await userEvent.fill(field, text)
    if (commit) await userEvent.keyboard('{Enter}')
  }

  /** Chooses an option of a select by its name. */
  async choose(trigger: HTMLElement, option: string) {
    if (this.run === 'mouse') {
      await click(trigger)
      const item = await vi.waitFor(() =>
        found(() => optionNamed(option), `an option “${option}” in the list`),
      )
      await click(item)
      return
    }
    await tabTo(trigger)
    await userEvent.keyboard('{Enter}')
    const list = await vi.waitFor(() => found(() => listOf(trigger), 'an open list of options'))
    const options = () => [...list.querySelectorAll<HTMLElement>('[role="option"]')]
    const to = options().findIndex((each) => accessibleText(each) === option)
    if (to === -1) throw new Error(`The list has no option “${option}”.`)
    const highlighted = () =>
      options().findIndex(
        (each) => each === document.activeElement || each.hasAttribute('data-highlighted'),
      )
    // One arrow at a time, each once the list has moved its highlight.
    for (let step = 0; step < options().length + 2; step += 1) {
      const at = await vi.waitFor(() => {
        const index = highlighted()
        if (index === -1) throw new Error('No option has focus yet.')
        return index
      })
      if (at === to) break
      await userEvent.keyboard(to > at ? '{ArrowDown}' : '{ArrowUp}')
      await vi.waitFor(() => expect(highlighted()).not.toBe(at))
    }
    expect(accessibleText(options()[highlighted()] as HTMLElement)).toBe(option)
    await userEvent.keyboard('{Enter}')
  }

  /** Chooses an option of a combobox: its words typed to find it, then the option chosen. */
  async search(input: HTMLElement, option: string) {
    await this.write(input, option)
    if (this.run === 'mouse') {
      const item = await vi.waitFor(() =>
        found(() => optionNamed(option), `an option “${option}” in the list`),
      )
      await click(item)
      return
    }
    // Focus stays in the field; the arrows move the option it points at.
    const active = () => {
      const id = input.getAttribute('aria-activedescendant')
      const element = id === null ? null : document.getElementById(id)
      return element === null ? null : accessibleText(element)
    }
    for (let step = 0; step < 60 && active() !== option; step += 1) {
      const before = active()
      await userEvent.keyboard('{ArrowDown}')
      await vi.waitFor(() => expect(active()).not.toBe(before))
    }
    expect(active()).toBe(option)
    await userEvent.keyboard('{Enter}')
  }

  /**
   * Chooses an item of a menu its trigger opens, by its name or a pattern of it. Given two, the
   * first opens a menu beside it, and the second is chosen there.
   */
  async menu(trigger: HTMLElement, item: string | RegExp, inner?: string) {
    // A menu that just closed takes a moment to let go; a press before then does not open it.
    await vi.waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())
    await settle()
    if (this.run === 'mouse') {
      await click(trigger)
      for (const each of inner === undefined ? [item] : [item, inner]) {
        const entry = await vi.waitFor(() => found(() => menuItem(each), `the menu item ${each}`))
        await click(entry)
      }
      return
    }
    await tabTo(trigger)
    await userEvent.keyboard('{Enter}')
    await this.walkMenu(item)
    if (inner === undefined) {
      await userEvent.keyboard('{Enter}')
      return
    }
    await userEvent.keyboard('{ArrowRight}')
    await this.walkMenu(inner)
    await userEvent.keyboard('{Enter}')
  }

  /** Moves down an open menu with the arrows to an item. */
  private async walkMenu(item: string | RegExp) {
    const wanted = await vi.waitFor(() => found(() => menuItem(item), `the menu item ${item}`))
    for (let step = 0; step < 60 && document.activeElement !== wanted; step += 1) {
      await userEvent.keyboard('{ArrowDown}')
      await settle()
    }
    expect(document.activeElement).toBe(wanted)
  }

  /**
   * Chooses a radio button of a group by its name, or by the first words of a choice that says
   * more under its name, as a choice card does.
   */
  async radio(group: HTMLElement, name: string) {
    const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')]
    const named = (each: HTMLElement) => accessibleText(each) === name
    const opens = (each: HTMLElement) => accessibleText(each).startsWith(name)
    const matches = radios.some(named) ? named : opens
    const target = radios.find(matches)
    if (target === undefined) throw new Error(`The group has no choice “${name}”.`)
    if (this.run === 'mouse') {
      // A choice card draws its words over its radio, so the words are what a person clicks.
      const words = target.getAttribute('aria-labelledby')?.split(/\s+/)[0]
      const label = words === undefined ? null : document.getElementById(words)
      await click(label !== null && target.contains(label) === false ? label : target)
      await vi.waitFor(() => expect(target.getAttribute('aria-checked')).toBe('true'))
      return
    }
    // The group's Tab stop is its checked radio, or the group itself, which hands focus on.
    await tabTo(group)
    const all = () => [...group.querySelectorAll<HTMLElement>('[role="radio"]')]
    const focused = () => all().indexOf(document.activeElement as HTMLElement)
    const to = () => all().findIndex(matches)
    // One arrow at a time, each once focus has moved, which also checks the radio it reaches.
    for (let step = 0; step < radios.length + 2; step += 1) {
      const at = await vi.waitFor(() => {
        const index = focused()
        if (index === -1) throw new Error('No radio has focus yet.')
        return index
      })
      if (at === to()) break
      await userEvent.keyboard(to() > at ? '{ArrowRight}' : '{ArrowLeft}')
      await vi.waitFor(() => expect(focused()).not.toBe(at))
    }
    // Tab onto a group with no choice yet focuses its first radio without choosing it.
    if (all()[to()]?.getAttribute('aria-checked') !== 'true') await userEvent.keyboard(' ')
    await vi.waitFor(() =>
      expect(all()[to()]?.getAttribute('aria-checked'), `the choice “${name}”`).toBe('true'),
    )
  }
}

/** Whether `scope` holds an editor of a value labelled `label`, of any kind `enterValue` types. */
export function hasEditor(scope: HTMLElement, label: string): boolean {
  const named = CSS.escape(label)
  if (
    scope.querySelector(
      `input[aria-label="${named}"], [role="switch"][aria-label="${named}"], [role="combobox"][aria-label="${named}"]`,
    ) !== null
  ) {
    return true
  }
  const buttons = [...scope.querySelectorAll<HTMLElement>('button')]
  if (
    buttons.some(
      (each) =>
        accessibleText(each) === `Add item to ${label}` ||
        accessibleText(each) === `Edit rows of ${label}` ||
        (each.hasAttribute('aria-expanded') && accessibleText(each) === label),
    )
  ) {
    return true
  }
  return [...scope.querySelectorAll<HTMLElement>('textarea')].some(
    (each) => labelOf(each) === label,
  )
}

/** The words a control is named by: its label, or its text. */
export function accessibleText(element: Element): string {
  const labelled = element.getAttribute('aria-labelledby')
  if (labelled !== null) {
    return labelled
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim()
  }
  return (element.getAttribute('aria-label') ?? element.textContent ?? '').trim()
}

/** The open list of a select, by its trigger: another select's list may still be on its way out. */
const listOf = (trigger: HTMLElement) => {
  const id = trigger.getAttribute('aria-controls')
  const list = id === null ? null : document.getElementById(id)
  return list !== null && list.checkVisibility() ? list : null
}

const menuItem = (name: string | RegExp) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (each) =>
      (typeof name === 'string'
        ? accessibleText(each) === name
        : name.test(accessibleText(each))) && each.checkVisibility(),
  ) ?? null

/** The value a cell's control shows, as the data holds it. */
export function cellValue(cell: HTMLElement): Json | undefined {
  if (cell.getAttribute('role') === 'switch') return cell.getAttribute('aria-checked') === 'true'
  if (cell instanceof HTMLInputElement) return cell.value
  return undefined
}

const optionNamed = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (each) => accessibleText(each) === name && each.checkVisibility(),
  ) ?? null

/* Reading the page                                                           */
/* -------------------------------------------------------------------------- */

/** The label a field's FormField gives it, by `for` or `aria-labelledby`. */
export function labelOf(control: HTMLElement): string | null {
  const labelled = control.getAttribute('aria-labelledby')
  if (labelled !== null) return accessibleText(control)
  if (control.id !== '') {
    const label = document.querySelector(`label[for="${CSS.escape(control.id)}"]`)
    if (label !== null) return label.textContent?.trim() ?? null
  }
  return control.getAttribute('aria-label') ?? control.closest('label')?.textContent?.trim() ?? null
}

/** The control matching `selector` whose label is `words`, inside `scope`. */
export function labelled(scope: HTMLElement, words: string, selector: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>(selector)].find(
      (each) => labelOf(each)?.replace(/\s*\*$/, '') === words,
    ) ?? null
  )
}

/** A row's first line: its title, without the description under it. */
export function firstLine(button: HTMLElement): string {
  const title = button.querySelector('[data-list-part="title"]')
  return (title?.textContent ?? button.textContent ?? '').trim()
}
