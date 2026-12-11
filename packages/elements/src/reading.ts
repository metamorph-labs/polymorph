import { decode, Unreadable, type TemporalCodecs } from './attributes'
import {
  camel,
  kebab,
  PREFIX,
  type Codec,
  type ElementCallback,
  type ElementDefinition,
} from './definition'

/**
 * How a page-written element reads its markup into its member's props
 * (`@polymorph/elements/reading`). The element base class reads through these
 * functions in the browser (`element.ts`), and `polymorph prerender` reads
 * through the same functions on a server, so a member a server renders is
 * given the props the element gives it. Nothing here touches a document.
 */

/**
 * The attribute that marks an element whose member a server rendered into it
 * (`polymorph prerender`): its children are the member's rendering, followed
 * by a `<template>` that holds what the page wrote (`AUTHORED`). The element
 * draws no box, as a rendering element does, and renders its member from the
 * template's content once its code has loaded.
 */
export const PRERENDERED = 'data-poly-prerendered'

/**
 * The attribute of the `<template>` a prerendered element holds after its
 * rendering: its content is the children the page wrote. The attributes the
 * element's member takes off the element (`moves`) are kept on the template,
 * each under `HELD` and its own name, so the rendering alone names, labels
 * and describes the member.
 */
export const AUTHORED = 'data-poly-authored'

/** The prefix of an attribute the authored template keeps for its element: `data-poly-title`. */
export const HELD = 'data-poly-'

/** Whether a text is the line breaks and indentation a JSX author writes between nodes, which JSX drops. */
export const layoutText = (text: string): boolean => /^\s*$/.test(text) && /\n/.test(text)

/** Attributes that are a member's props and do harm on an element that draws no box. */
export const moves = (attribute: string): boolean =>
  attribute === 'id' ||
  attribute === 'title' ||
  attribute === 'role' ||
  attribute.startsWith('aria-')

/** Attributes of a structural part that its root never takes. */
export const KEPT: ReadonlySet<string> = new Set(['slot', 'class', 'style', 'listens'])

/** The slot prop a `slot` attribute names: `secondary-action` is `secondaryAction`. */
export const slotProp = (name: string): string =>
  name === '' ? 'children' : name.split('.').map(camel).join('.')

/** The event types a `listens` attribute names: `dismiss` and `poly-dismiss` are `poly-dismiss`. */
export const listened = (value: string | null): ReadonlySet<string> =>
  new Set(
    (value ?? '')
      .split(/\s+/)
      .filter((word) => word !== '')
      .map((word) => (word.startsWith(PREFIX) ? word : `${PREFIX}${kebab(word)}`)),
  )

/** What a structural part written outside its member says: it renders nothing there. */
export const strayPart = (definition: ElementDefinition): string =>
  `<${definition.tag}> renders only inside <${definition.within ?? 'its member'}>, which draws it; outside it the element renders nothing`

/** An attribute's text as its prop reads it, or the sentence that says why it cannot be read. */
export type Reading = { readonly value: unknown } | { readonly fault: string }

/**
 * An attribute's text read through its prop's codec. Text the codec cannot
 * read is a fault, named by `source` (`<poly-progress value>`), and the prop
 * reads as unset.
 */
export function readText(
  codec: Codec,
  text: string | null,
  source: string,
  temporal?: TemporalCodecs,
): Reading {
  try {
    return { value: decode(codec, text, temporal) }
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error
    return { fault: `${source}: ${error.message}; the prop is unset` }
  }
}

/**
 * A JSON value with every callback its objects require and lack completed:
 * each completed callback calls `dispatch` with its event's type and the
 * object, its index in its list, and the value the member passed it, if any.
 * The page's own objects are copied, not changed, and a value that lacks
 * none is the page's as it is.
 */
export function complete(
  callbacks: readonly ElementCallback[],
  value: unknown,
  dispatch: (type: string, detail: Record<string, unknown>) => unknown,
  at = '',
  index: number | null = null,
): unknown {
  if (Array.isArray(value)) {
    let changed = false
    const items = value.map((item: unknown, position) => {
      const completed = complete(callbacks, item, dispatch, at, position)
      if (completed !== item) changed = true
      return completed
    })
    return changed ? items : value
  }
  if (value === null || typeof value !== 'object') return value
  const prototype = Object.getPrototypeOf(value) as unknown
  if (prototype !== Object.prototype && prototype !== null) return value
  const object = value as Record<string, unknown>
  let copy: Record<string, unknown> | null = null
  for (const callback of callbacks) {
    if (callback.at !== at || typeof object[callback.name] === 'function') continue
    const kind = callback.where ?? []
    if (!kind.every(({ field, is }) => is.includes((object[field] as string | undefined) ?? null)))
      continue
    copy ??= { ...object }
    copy[callback.name] = (...args: unknown[]) =>
      dispatch(callback.type, {
        item: object,
        index,
        ...(args.length > 0 ? { value: args[0] } : {}),
      })
  }
  for (const [field, inner] of Object.entries(object)) {
    const next = at === '' ? field : `${at}.${field}`
    if (!callbacks.some((callback) => callback.at === next || callback.at.startsWith(`${next}.`)))
      continue
    const completed = complete(callbacks, inner, dispatch, next, null)
    if (completed === inner) continue
    copy ??= { ...object }
    copy[field] = completed
  }
  return copy ?? object
}
