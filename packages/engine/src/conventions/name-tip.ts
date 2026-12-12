'use client'

import { TOOLTIP_DELAY_MS, TOOLTIP_SKIP_DELAY_MS } from './tooltip'

/**
 * The name tip: an icon-only Button's label, shown in a bubble while the
 * pointer rests on the button or keyboard focus is on it
 * (`design/components/button.md`). A Button with a visible label needs none,
 * and every icon-only Button gets one without a `<Tooltip>` around it.
 *
 * It is not the Tooltip member. A Tooltip's machinery (Radix's positioner in
 * React, Zag's machine and popper elsewhere) would reach every bundle that
 * draws a Button, so the tip is this one small behaviour, which every web
 * renderer's Button calls on its `<button>`, as do the members that draw
 * Button's icon-only box without the Button member (SplitButton's chevron,
 * CopyButton, AvatarButton and Pagination's arrows drawn as links).
 *
 * - **What it shows.** The `label` the Button would have drawn, in the class
 *   the Button's recipe gives it, which composes the Tooltip's bubble. The
 *   bubble is for the eye: it is `aria-hidden`, so the button's name stays its
 *   `aria-label` and nothing is announced twice.
 * - **When.** Hover by a mouse opens it after `TOOLTIP_DELAY_MS`, at once
 *   while another tip shows or within `TOOLTIP_SKIP_DELAY_MS` of one closing.
 *   After a press, hover opens none until the pointer moves: a Menu or Dialog
 *   the press opens moves the page under the resting pointer, which enters
 *   the trigger or a close button again without the reader pointing at it.
 *   Touch and pen contact do not open it. Focus opens it when the person
 *   moved focus to the button with the keyboard: the last key pressed was
 *   Tab, an arrow key, Home or End, the focus came with that key or within two
 *   frames of its release, and the button matches `:focus-visible`.
 *   So roving focus a member gives on an arrow key opens it, and focus a
 *   script gives after Enter, Space or a press does not: a Dialog that puts
 *   focus on its icon-only close button opens no tip, and the first Escape
 *   closes the Dialog.
 * - **Closing.** The pointer leaving the button, the bubble and the gap
 *   between them; blur; Escape; a press anywhere; a scroll of anything that
 *   holds the button; and the function this returns, which the Button calls
 *   when it unmounts, is disabled or loses its icon. Escape on an open tip
 *   closes the tip and nothing else, however it opened: the key does not reach
 *   the page, so a Dialog or Menu around the button stays open and focus stays
 *   where it is (WCAG 1.4.13).
 * - **Never twice.** A button inside a Tooltip's trigger (`data-tooltip-part`)
 *   shows the app's Tooltip instead, decided when a tip would open.
 * - **Never in the way.** The bubble takes no pointer events. Whether the
 *   pointer rests on it is read from where the pointer is, so the pointer may
 *   move onto it (WCAG 1.4.13) while every click goes to what is under it.
 *   Nothing is added inside or around the button.
 * - **Above everything.** The bubble is a manual popover, so it is drawn in
 *   the top layer, over a Dialog, Drawer, Popover or Menu the button sits in.
 *   It is a child of the document's body, where every renderer mounts its
 *   portals, so it wears the page's pairing, mode and density, as a Tooltip's
 *   bubble does.
 * - **A folded label.** A Button that draws its label beside its icon draws
 *   its icon alone where the region it sits in folds the label (AppShell's top
 *   bar on a phone, `button.module.css`). Such a Button passes `folds`, and its
 *   tip opens only while its label is folded, which the Button's own
 *   `--pm-action-label` says when a tip would open.
 *
 * Nothing runs on a server, and no element exists until a tip first opens.
 * The page shares one bubble, which leaves the document when its tip closes,
 * and one set of listeners on the window, added when the first button takes a
 * tip.
 */

/**
 * The custom property a Button's recipe sets to `folded` on a Button whose
 * label its region folds to the icon (`button.module.css`).
 */
const ACTION_LABEL = '--pm-action-label'

/** Whether the control's recipe has folded its label, so only its icon is drawn. */
function folded(control: Element): boolean {
  return getComputedStyle(control).getPropertyValue(ACTION_LABEL).trim() === 'folded'
}

/** The page's one bubble, made when a tip first opens. */
let bubble: HTMLElement | undefined
/** The button whose tip shows. */
let owner: Element | undefined
/** True when the pointer opened the tip, so the pointer's place decides when it closes. */
let held = false
/** When the last tip closed, for the skip delay: never, at first. */
let closedAt = 0
/**
 * The time of the last key pressed, while that key moves focus (Tab, an arrow key, Home, End), no
 * press came since, and the key is down or was released within two frames; otherwise 0. A member
 * that roves focus gives it during the key or a frame later, so that focus is counted. Focus a
 * script gives later is not: a Lightbox that opens some time after an arrow key puts focus on its
 * close button with no tip, and the first Escape closes it. `tooltip-hold.ts` answers a different question for an open Tooltip: whether any key or a
 * press came before a focus. A Dialog opened with Enter gives its close button focus after a key,
 * which is keyboard focus there and is not a move here. The tip keeps this one flag instead of
 * reading that module's notes, because the tip ships in every bundle that draws a Button and the
 * notes cost more than the Button fixtures' size ceilings leave (`scripts/size/README.md`).
 */
let moving = 0
/**
 * Where the pointer last pressed, until it moves. A press closes any tip, and no tip opens on
 * hover until the pointer moves, because a control the page moves under a resting pointer is not
 * one the reader pointed at.
 */
let pressedAt: { x: number; y: number } | null = null
/** One control whose name tip may open. */
interface Tip {
  control: Element
  label: string
  className: string | undefined
  folds: boolean
  timer: ReturnType<typeof setTimeout> | undefined
}

/** Every control that currently takes a tip. Events reach these through the window. */
const tips = new Map<Element, Tip>()

/** True once the window's delegated listeners are added, with the first tip. */
let listening = false

/**
 * Adds each of `handlers` to `target`, captured, until `signal` aborts. On the
 * window, capturing reads Escape before any listener of the page's and sees
 * the non-bubbling enter, leave, focus and blur events of every tipped control.
 */
function listen(target: EventTarget, handlers: Record<string, (event: Event) => void>): void {
  for (const type in handlers) {
    target.addEventListener(type, handlers[type] as EventListener, { capture: true })
  }
}

/**
 * Whether the pointer is on the bubble, or in the column the button's width
 * makes from the bubble's far edge to the button's: the button and the gap.
 */
function over({ clientX: x, clientY: y }: PointerEvent): boolean {
  const button = (owner as Element).getBoundingClientRect()
  const tip = (bubble as HTMLElement).getBoundingClientRect()
  return (
    (x >= tip.left && x <= tip.right && y >= tip.top && y <= tip.bottom) ||
    (x >= button.left &&
      x <= button.right &&
      y >= Math.min(tip.top, button.top) &&
      y <= Math.max(tip.bottom, button.bottom))
  )
}

function close(): void {
  if (!owner) return
  owner = undefined
  closedAt = Date.now()
  ;(bubble as HTMLElement).remove()
}

/**
 * Places the bubble centred over the button, the Tooltip's default side, or
 * under it when it would cross the window's top edge and the window has more
 * room below. The bubble's far edge is placed, and the margin the Tooltip's
 * recipe gives its edge that faces the button is the gap. It stays inside the
 * window's width.
 */
function place(button: Element, tip: HTMLElement): void {
  const { clientWidth, clientHeight } = document.documentElement
  const edges = button.getBoundingClientRect()
  const { style, dataset } = tip
  dataset.side = 'top'
  style.top = ''
  style.bottom = `${clientHeight - edges.top}px`
  // Measured from the window's start edge, where nothing narrows the bubble.
  style.left = '0'
  const width = tip.offsetWidth
  if (tip.getBoundingClientRect().top < 0 && clientHeight - edges.bottom > edges.top) {
    dataset.side = 'bottom'
    style.top = `${edges.bottom}px`
    style.bottom = ''
  }
  style.left = `${Math.max(0, Math.min(clientWidth - width, edges.left + (edges.width - width) / 2))}px`
}

function open(
  button: Element,
  label: string,
  className: string | undefined,
  pointer: boolean,
): void {
  // The app's Tooltip around the button shows its own bubble.
  if (button.closest('[data-tooltip-part]')) return
  if (!bubble) {
    bubble = document.createElement('div')
    bubble.popover = 'manual'
    bubble.ariaHidden = 'true'
  }
  // Each member passes its recipe's class.
  bubble.className = className as string
  bubble.textContent = label
  if (!owner) {
    document.body.append(bubble)
    bubble.showPopover?.()
  }
  owner = button
  held = pointer
  place(button, bubble)
}

/** The tipped control in an event's path, if it has one. */
function tipOf(event: Event): Tip | undefined {
  for (const target of event.composedPath()) {
    if (target instanceof Element) {
      const tip = tips.get(target)
      if (tip) return tip
    }
  }
  return undefined
}

function wait(tip: Tip): void {
  clearTimeout(tip.timer)
  tip.timer = undefined
}

const mine = (tip: Tip): boolean => owner === tip.control

/** Opens a current tip, after a wait or a keyboard focus. */
function show(tip: Tip, pointer: boolean): void {
  if (
    tips.get(tip.control) !== tip ||
    !tip.control.isConnected ||
    (tip.folds && !folded(tip.control))
  )
    return
  open(tip.control, tip.label, tip.className, pointer)
}

function dismiss(tip: Tip): void {
  wait(tip)
  if (mine(tip)) close()
}

/** Adds the page's one controller for every name tip. */
function start(): void {
  if (listening) return
  listening = true
  listen(window, {
    keydown(event) {
      const { key, isComposing } = event as KeyboardEvent
      // A synthetic key has no time, and 1 stands for it.
      moving = /^(Tab|Arrow|Home|End)/.test(key) ? event.timeStamp || 1 : 0
      // A button that left the document without its Button's leave takes no key from the page.
      if (owner && !owner.isConnected) close()
      if (!owner || key !== 'Escape' || isComposing) return
      event.preventDefault()
      event.stopPropagation()
      close()
    },
    keyup() {
      const key = moving
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (moving === key) moving = 0
        }),
      )
    },
    pointerdown(event) {
      moving = 0
      const { clientX: x, clientY: y } = event as PointerEvent
      pressedAt = { x, y }
      for (const tip of tips.values()) wait(tip)
      close()
    },
    pointermove(event) {
      const { clientX: x, clientY: y } = event as PointerEvent
      if (pressedAt && (pressedAt.x !== x || pressedAt.y !== y)) pressedAt = null
      if (owner && held && !over(event as PointerEvent)) close()
    },
    pointerover(event) {
      const tip = tipOf(event)
      if (!tip) return
      const { pointerType, clientX: x, clientY: y, relatedTarget } = event as PointerEvent
      if (relatedTarget instanceof Node && tip.control.contains(relatedTarget)) return
      if (pointerType !== 'mouse' || mine(tip)) return
      // The browser enters the control again when the page moves under a resting pointer, so
      // an earlier wait ends before a new one starts. A pointer that has not moved since its
      // last press starts no wait.
      wait(tip)
      if (pressedAt && pressedAt.x === x && pressedAt.y === y) return
      if (owner || Date.now() - closedAt < TOOLTIP_SKIP_DELAY_MS) show(tip, true)
      else tip.timer = setTimeout(show, TOOLTIP_DELAY_MS, tip, true)
    },
    pointerout(event) {
      const tip = tipOf(event)
      if (!tip) return
      const { relatedTarget } = event as PointerEvent
      if (!(relatedTarget instanceof Node) || !tip.control.contains(relatedTarget)) wait(tip)
    },
    click(event) {
      const tip = tipOf(event)
      if (tip) dismiss(tip)
    },
    blur(event) {
      const tip = tipOf(event)
      if (tip && event.target === tip.control) dismiss(tip)
    },
    focus(event) {
      const tip = tipOf(event)
      if (!tip || event.target !== tip.control || !moving) return
      // Open a frame later, once the browser has scrolled the control into view.
      requestAnimationFrame(() => {
        if (tips.get(tip.control) !== tip || !tip.control.matches(':focus-visible')) return
        if (mine(tip)) held = false
        else show(tip, false)
      })
    },
    scroll(event) {
      // `contains` is false for no owner.
      if ((event.target as Node).contains(owner as Element)) close()
    },
  })
}

/**
 * Gives `control` a name tip showing `label`, drawn with `className`, and
 * returns the function that takes it away. With no control or no label it
 * gives nothing: a Button passes `label` only while it is icon-only, or draws
 * an icon beside its label, and is enabled, and calls the returned function
 * before it passes a new one. With `folds` the control draws `label` beside
 * its icon, and the tip opens only while its region has folded the label.
 */
export function nameTip(
  control: Element | null | undefined,
  label: string | undefined,
  className: string | undefined,
  folds = false,
): () => void {
  if (!control || !label) return () => {}
  start()
  const previous = tips.get(control)
  if (previous) dismiss(previous)
  const tip: Tip = { control, label, className, folds, timer: undefined }
  tips.set(control, tip)
  let heldByCaller = true
  return () => {
    if (!heldByCaller) return
    heldByCaller = false
    if (tips.get(control) !== tip) return
    tips.delete(control)
    dismiss(tip)
  }
}
