import type { FrameRect } from './protocol'

/**
 * Where each element of a drawn screen is, by its lasting id.
 *
 * The drawing (`@polymorph/react/screen`) draws each element of a screen as a component that
 * takes the walk's node as its `screenNode` prop, and the node carries the element's lasting id.
 * A member draws its own DOM, and no wrapper may sit between a member and its parent's DOM,
 * because a recipe's child selectors and a grid's tracks read that DOM. So the place of an
 * element is read from React's tree of the drawing: each node's component, then the first DOM
 * nodes inside it. Its rectangle is the union of theirs. A portal's content (an open menu) is
 * drawn outside the page's flow and is not counted in the element that opened it.
 *
 * React keeps its tree on the container under `__reactContainer$…`, and each fiber has `child`,
 * `sibling`, `tag`, `stateNode` and `memoizedProps`. These are React's own names, not a published
 * interface. React's developer tools read the same, and the screen frame's test holds them: an
 * upgrade of React that renames one fails it.
 */

/** The fields of a fiber this module reads. */
interface Fiber {
  tag: number
  child: Fiber | null
  sibling: Fiber | null
  stateNode: unknown
  memoizedProps: unknown
}

/** React's tag for a portal. */
const PORTAL = 4

/** The drawing's tree as last committed, or `null` when the container holds no React root. */
function committedTree(container: Element): Fiber | null {
  const key = Object.keys(container).find((name) => name.startsWith('__reactContainer$'))
  if (key === undefined) return null
  const stored = (container as unknown as Record<string, Fiber | null>)[key] ?? null
  // The container keeps the root fiber it was made with. The root's `current` is the tree React
  // committed last, which the stored fiber is only every other commit.
  const root = stored?.stateNode as { current?: Fiber } | null | undefined
  return root?.current ?? stored
}

/** The lasting id of the element a fiber draws, when it draws one that has an id. */
function lastingIdOf(fiber: Fiber): string | undefined {
  const props = fiber.memoizedProps
  if (typeof props !== 'object' || props === null || !('screenNode' in props)) return undefined
  const node = (props as { screenNode: unknown }).screenNode
  if (typeof node !== 'object' || node === null || !('id' in node)) return undefined
  const id = (node as { id: unknown }).id
  return typeof id === 'string' ? id : undefined
}

type Drawn = Element | Text

const isDrawn = (value: unknown): value is Drawn =>
  value instanceof Element || value instanceof Text

/** The boxes a DOM node draws: its own, or its children's when it draws none of its own. */
function boxesOf(node: Drawn, into: DOMRect[]): void {
  if (node instanceof Text) {
    const range = document.createRange()
    range.selectNodeContents(node)
    const rect = range.getBoundingClientRect()
    if (rect.width > 0 || rect.height > 0) into.push(rect)
    return
  }
  const rect = node.getBoundingClientRect()
  if (rect.width > 0 || rect.height > 0) {
    into.push(rect)
    return
  }
  // An element with `display: contents` has no box, and its children are where it is.
  if (getComputedStyle(node).display !== 'contents') return
  for (const child of node.childNodes) if (isDrawn(child)) boxesOf(child, into)
}

/** The rectangle that holds every box, in page pixels, or `null` when there is none. */
function union(nodes: readonly Drawn[]): FrameRect | null {
  const boxes: DOMRect[] = []
  for (const node of nodes) boxesOf(node, boxes)
  if (boxes.length === 0) return null
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  const right = Math.max(...boxes.map((box) => box.right))
  const bottom = Math.max(...boxes.map((box) => box.bottom))
  const round = (value: number) => Math.round(value * 100) / 100
  return {
    x: round(left + window.scrollX),
    y: round(top + window.scrollY),
    width: round(right - left),
    height: round(bottom - top),
  }
}

/** The DOM nodes each element with a lasting id draws first, by that id, in document order. */
function drawnById(container: Element): Map<string, Drawn[]> {
  const found = new Map<string, Drawn[]>()
  const tree = committedTree(container)
  if (tree === null) return found

  /** The first DOM nodes inside a fiber, noting each element with an id on the way. */
  const visit = (fiber: Fiber): Drawn[] => {
    const first: Drawn[] = []
    for (let child = fiber.child; child !== null; child = child.sibling) {
      if (child.tag === PORTAL) {
        visit(child)
        continue
      }
      const inside = visit(child)
      const drawn = isDrawn(child.stateNode) ? [child.stateNode] : inside
      first.push(...drawn)
      const id = lastingIdOf(child)
      if (id !== undefined && !found.has(id)) found.set(id, drawn)
    }
    return first
  }
  visit(tree)
  return found
}

/** Each element drawn in `container` that has a lasting id, by that id, where it is drawn. */
export function layoutOf(container: Element): Record<string, FrameRect> {
  const layout: Record<string, FrameRect> = {}
  for (const [id, nodes] of drawnById(container)) {
    const rect = union(nodes)
    if (rect !== null) Object.defineProperty(layout, id, { value: rect, enumerable: true })
  }
  return layout
}

/**
 * The lasting id of the element each DOM node is the first node of. A node inside an element is
 * the element's when no element nearer it has an id.
 */
export function ownersOf(container: Element): Map<Element | Text, string> {
  const owners = new Map<Element | Text, string>()
  for (const [id, nodes] of drawnById(container)) {
    for (const node of nodes) if (!owners.has(node)) owners.set(node, id)
  }
  return owners
}

/**
 * The DOM nodes the element with a lasting id draws first, outside any portal: what holds the
 * text it draws. Empty when it draws nothing.
 */
export function nodesOf(container: Element, id: string): readonly (Element | Text)[] {
  return drawnById(container).get(id) ?? []
}

/** The first DOM element a fiber draws, in the document's order, outside any portal. */
function firstElement(fiber: Fiber): Element | null {
  for (let child = fiber.child; child !== null; child = child.sibling) {
    if (child.tag === PORTAL) continue
    if (child.stateNode instanceof Element) return child.stateNode
    const inner = firstElement(child)
    if (inner !== null) return inner
  }
  return null
}

/** The first DOM element drawn for the element with a lasting id, for a computed value. */
export function elementOf(container: Element, id: string): Element | null {
  const tree = committedTree(container)
  if (tree === null) return null
  const stack: Fiber[] = [tree]
  while (stack.length > 0) {
    const fiber = stack.pop() as Fiber
    if (lastingIdOf(fiber) === id) return firstElement(fiber)
    for (let child = fiber.child; child !== null; child = child.sibling) stack.push(child)
  }
  return null
}
