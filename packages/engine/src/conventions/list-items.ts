import { agentPress } from './agent'
import { swipeActionsOf } from './swipe-actions'

/**
 * What an agent picks in a List, and how it picks one, for every renderer's
 * List (`design/components/list.md`, Agent). The application composes the
 * items as children, so the List holds no list of them: these read the items
 * from the List's `<ul>` in the document. ErrorSummary reads its errors' links
 * from its `<ul>`, and Timeline the events that open their detail from its
 * `<ol>`, with the same functions (`error-summary.md` and `timeline.md`,
 * Agent), so each reads a link and its id the same way.
 *
 * Each takes the class the List's recipe gives the link or the button that
 * takes an item's press, as the member reads it from its CSS module, where a
 * class may be missing. An item that is only read has no such element, so it
 * is not an item an agent picks. With no class there are no items.
 */

/** One item an agent can pick, as a `choices` state lists it. */
export interface ListItemChoice {
  readonly id: string
  readonly label: string
}

interface Found {
  readonly choice: ListItemChoice
  readonly element: HTMLElement
  readonly current: boolean
}

/** A selector for every class a class attribute's value holds: `a b` is `.a.b`. */
const selectorOf = (classes: string): string =>
  classes
    .split(/\s+/)
    .filter((name) => name !== '')
    .map((name) => `.${CSS.escape(name)}`)
    .join('')

const words = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim()

/** Each item's link or button, in document order, with the id it is picked by. */
function found(list: Element | null | undefined, target: string | undefined): Found[] {
  if (!list || !target || selectorOf(target) === '') return []
  // `Array.from`, not a spread: the packages that build the engine's source type it without the
  // DOM's iterables. An item of a list drawn inside this one belongs to that list, whichever of
  // the two list elements each is.
  const items = Array.from(list.querySelectorAll<HTMLElement>(selectorOf(target))).filter(
    (element) => element.closest('ul, ol') === list,
  )
  const taken = new Set<string>()
  return items.map((element) => {
    const label = words(element.textContent)
    // The `href` as the item writes it, not as the browser resolves it.
    const base = element.getAttribute('href') ?? label
    let id = base
    for (let seen = 2; taken.has(id); seen += 1) id = `${base} (${seen})`
    taken.add(id)
    return {
      element,
      current: (element.getAttribute('aria-current') ?? 'false') !== 'false',
      choice: { id, label },
    }
  })
}

/**
 * The items an agent can pick: each item of the list that navigates or is
 * picked, in document order. An item's id is its `href` where it has one, else
 * its title, so an id names the same item in every renderer and still names it
 * when items are added around it. A second item that would share an id takes
 * ` (2)` after it, a third ` (3)`, so every row a person can press is a choice.
 */
export function listItems(
  list: Element | null | undefined,
  target: string | undefined,
): ListItemChoice[] {
  return found(list, target).map(({ choice }) => choice)
}

/** The id of the item whose link or button carries `aria-current`, or `null` when none does. */
export function currentListItem(
  list: Element | null | undefined,
  target: string | undefined,
): string | null {
  return found(list, target).find((item) => item.current)?.choice.id ?? null
}

/**
 * Picks the item an id names by pressing its link or button with the
 * element's own `click()`, so `onSelect` runs, and the application's router or
 * the browser takes a link, as they take a person's press. Throws for an id
 * that names no item.
 */
export function chooseListItem(
  list: Element | null | undefined,
  target: string | undefined,
  id: string,
): void {
  const match = found(list, target).find((item) => item.choice.id === id)
  if (match === undefined) throw new Error(`No item in the list has the id "${id}".`)
  agentPress(match.element)
}

/** One action an agent can run, as a `choices` state lists it. */
export interface ListActionChoice {
  readonly id: string
  readonly label: string
  readonly disabled?: true
  readonly destructive?: true
}

interface FoundAction {
  readonly choice: ListActionChoice
  readonly run: (() => void) | undefined
}

/** Each action of each item of the list that has one, in document order, with its id. */
function foundActions(list: Element | null | undefined): FoundAction[] {
  if (!list) return []
  const out: FoundAction[] = []
  const taken = new Map<string, number>()
  for (const row of Array.from(list.querySelectorAll('li'))) {
    if (row.closest('ul, ol') !== list) continue
    const held = swipeActionsOf(row)
    if (held === undefined) continue
    const title = words(held.title())
    for (const action of [...(held.leading() ?? []), ...(held.trailing() ?? [])]) {
      const path = `${title} / ${action.id}`
      const seen = (taken.get(path) ?? 0) + 1
      taken.set(path, seen)
      out.push({
        run: action.onSelect,
        choice: {
          id: seen === 1 ? path : `${path} (${seen})`,
          label: action.label,
          ...(action.disabled === true ? { disabled: true as const } : {}),
          ...(action.tone === 'danger' ? { destructive: true as const } : {}),
        },
      })
    }
  }
  return out
}

/**
 * The actions an agent can run: each action of each item that has one, in document order, a
 * row's leading actions before its trailing ones. An action's id is its item's title and its own
 * `id` joined by ` / ` (`Ada Okafor / archive`), so an id names the same action in every
 * renderer and still names it when items are added around it; a repeated id takes ` (2)`,
 * ` (3)` after it. A disabled action is disabled, and a `danger`-toned one is destructive.
 */
export function listActions(list: Element | null | undefined): ListActionChoice[] {
  return foundActions(list).map(({ choice }) => choice)
}

/**
 * Runs the action an id names: its own `onSelect`, as a person's choice of its entry in the
 * row's menu does, without opening the menu or a tray. Throws for an id that names no action.
 */
export function runListAction(list: Element | null | undefined, id: string): void {
  const match = foundActions(list).find(({ choice }) => choice.id === id)
  if (match === undefined) throw new Error(`No action in the list has the id "${id}".`)
  match.run?.()
}

/**
 * The boxes of the list's own rows that hold each row's menu of actions
 * (`data-list-part="more"`), which the List withholds from an agent: the Menu and its Button
 * there offer the actions `listActions` lists.
 */
export function listActionMenus(list: Element | null | undefined): Element[] {
  if (!list) return []
  return Array.from(list.querySelectorAll('[data-list-part="more"]')).filter(
    (box) => box.closest('ul, ol') === list,
  )
}
