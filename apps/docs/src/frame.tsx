import type { ComponentStates } from '@polymorph/react'
import { defineIcons } from '@polymorph/engine'
import { DATA_ATTRS } from '@polymorph/theme'
import { Stack, Text } from '@polymorph/react-ui'
import { GALLERIES } from '@polymorph/react-ui/galleries'
import { StrictMode, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'

import { FAMILY_LOADERS, installFonts } from './fonts'
import {
  LOOK_PROTOCOL,
  matchingEntries,
  readLook,
  type LookAnswer,
  type LookMessage,
} from './frame-look'
import { holdForced } from './frame-states'
import { Gallery } from './harness/Gallery'
import { ensurePairing, installThemes } from './themes'

/**
 * The document inside the fixture frame.
 *
 * When a gallery entry has an open modal overlay, Radix marks everything outside
 * its portal `aria-hidden` and turns off `pointer-events` on `<body>`. That is
 * correct for a modal, but it disables a documentation page that renders seven
 * of them. So the entries stay open, and the docs page gives each entry its own
 * document, which contains the modality.
 *
 * That document is this one: a second Vite HTML entry, not a `createPortal` into
 * an iframe from the outer React tree. A portal is the obvious approach, but the
 * installed Radix rules it out. `@radix-ui/react-portal` resolves its container
 * as `containerProp || globalThis?.document?.body`, and the vocabulary's wrappers
 * pass no container. A same-realm subtree portalled into an iframe would
 * therefore portal every panel back into the outer body. The modality would not
 * be contained, and the panel would be positioned against the wrong viewport.
 * Only a separate browsing context changes `globalThis.document`, so the frame
 * boots its own module graph: its own React, its own Radix and its own portals,
 * all resolving to this document.
 *
 * Booting the app's own pipeline also brings the styling, without the style
 * mirroring a portal would need. The `@polymorph/react-ui` import carries `base.css`
 * and every component sheet (Vite injects them into this head in dev; the built
 * chunk graph links them in build). `installThemes` emits the theme CSS here as
 * `main.tsx` does for the page. The prepaint script in `frame.html` resolves
 * system and mode from the same localStorage before first paint. `installFonts`
 * loads the active system's families into this document. The parent only sets
 * the `src` URL and mirrors this document's `<html>` attributes
 * (FixtureFrame.tsx).
 *
 * An address with `look=1` asks for a look of the page's own instead (`frame-look.ts`): Studio's
 * system sheet draws a member's gallery under a design project's system, which the site does not
 * ship. Such a frame installs none of the site's themes and reads nothing the site stored. It
 * waits for its parent's `look`, wears the theme sheet, fonts, icons and mode the look carries,
 * and draws the gallery with the entries and in the interaction state it names (`frame-states.ts`).
 */

const params = new URLSearchParams(window.location.search)
/** The frame wears a look its parent sends, and none of the site's. */
const LOOK = params.get('look') === '1'

if (!LOOK) {
  installThemes()
  installFonts()
}

/**
 * Emits cross-pairing CSS inside the frame. The parent mirrors
 * `data-system`/`data-palette` onto this `<html>` when the toolbar changes them,
 * but it sends only attributes. The CSS block for a cross-pairing must be
 * emitted in this document, from this document's own catalogue. It arrives one
 * microtask after the attribute write, which is not visible in a fixture
 * specimen.
 */
function watchPairing(): void {
  const html = document.documentElement
  const observer = new MutationObserver(() => {
    const system = html.getAttribute(DATA_ATTRS.system)
    const palette = html.getAttribute(DATA_ATTRS.palette)
    if (system !== null && palette !== null) ensurePairing(system, palette)
  })
  observer.observe(html, {
    attributes: true,
    attributeFilter: [DATA_ATTRS.system, DATA_ATTRS.palette],
  })
}

/**
 * Stops an embedded specimen from taking focus. A standalone frame keeps native
 * behaviour.
 *
 * Radix focus management assumes its document is the whole page. An overlay
 * focuses its content on open and closes when focus leaves. With twelve
 * specimen documents booting under one page, each open overlay takes top-level
 * focus from the previous one. The frame that lost focus sees focus-outside, so
 * its overlay dismisses, and its `onCloseAutoFocus` re-focuses the trigger and
 * takes focus back. This repeats until every open entry has dismissed itself,
 * and the user's focus ends up inside a frame. This was observed, not inferred.
 *
 * The fix is a boot rule, not a component change. While this document does not
 * hold focus, programmatic `.focus()` does nothing. When a user enters the frame
 * (click or Tab), the browser focuses the document first, `document.hasFocus()`
 * becomes true, and every Radix behaviour (focus into the panel, trap,
 * restore-to-trigger) runs unchanged. Patching a prototype is normally avoided,
 * but this is this realm's own prototype in this app's own boot file. The
 * alternative is forwarding focus props through the whole vocabulary for a
 * problem only the docs frame has.
 *
 * Separately, this always stops the two window events that Radix Select closes
 * on to mimic a native popup: `resize` and `blur` (react-select's content
 * effect). When embedded, neither means what Radix assumes. The frame resizes
 * itself to fit a panel that just opened, so close-on-resize would dismiss every
 * panel as it opens, including one the user just clicked open. `blur` fires
 * whenever focus moves anywhere else on the docs page, so one click on the page
 * would close every open specimen. Real dismissals (Escape, outside click,
 * choosing an item) happen inside the frame's document and still work.
 * Repositioning still works, but not through floating-ui's `autoUpdate`, which
 * listens on window `resize`. It works through the frame's re-measure hooks
 * (`data-state` changes and `animationend`) and the scrollbar-width reflows a
 * self-resize causes. Checked by hand: every shipped open panel converges to its
 * natural size. This entry runs before React renders anything, so these
 * listeners are registered first, which guarantees that
 * `stopImmediatePropagation` takes effect.
 */
function guardEmbeddedFocus(): void {
  if (window.frameElement === null) return

  // A trusted gesture inside this document allows programmatic focus for a
  // short time, even before `hasFocus()` becomes true. Radix opens a Select on
  // `pointerdown`, which runs before the browser's default focus action focuses
  // this document. Dropping that first focus call would leave the user's
  // keyboard outside the overlay they just opened. Boot-time focus calls have no
  // gesture before them, so they are still blocked.
  let lastGesture = -Infinity
  const noteGesture = () => {
    lastGesture = performance.now()
  }
  for (const type of ['pointerdown', 'mousedown', 'keydown', 'touchstart']) {
    window.addEventListener(type, noteGesture, true)
  }

  const nativeFocus = HTMLElement.prototype.focus
  HTMLElement.prototype.focus = function (options?: FocusOptions) {
    if (!document.hasFocus() && performance.now() - lastGesture > 1000) return
    nativeFocus.call(this, options)
  }

  const suppress = (event: Event) => {
    event.stopImmediatePropagation()
  }
  window.addEventListener('resize', suppress)
  window.addEventListener('blur', suppress)
}

/**
 * The frame sizes itself. It measures its content and writes the result as the
 * `height` presentation attribute on its own `<iframe>` element, through
 * `window.frameElement` (allowed because the origin is the same). The parent
 * never styles the frame and React never updates the height, so nothing else
 * writes it. No `style` prop is used, as the red rules require of an app.
 * Geometry is data, as with Progress; here it is measured geometry passed as an
 * attribute.
 *
 * The measurement must handle portals and the feedback loop they create.
 * `body.scrollHeight` covers in-flow content. A Radix panel is `position: fixed`
 * inside a portal wrapper and is not in scrollable overflow, so every element's
 * border-box bottom is measured too. That alone causes a loop. A floating panel
 * is clamped by the viewport it opens into: the popper sets its max-height to
 * `innerHeight` minus its offsets and recomputes on every resize. Sizing the
 * viewport by the clamped panel therefore shrinks both together. (Observed: a
 * four-option Select settled at an 85px listbox with its items squashed.) The
 * code tells three cases apart:
 *
 *  - **Floating panel** (open, floating, anchored below something, so its top is
 *    away from the viewport edge). A clamped panel always ends within the
 *    popper's collision margin of the bottom edge. Touching the edge therefore
 *    means it needs more room, and the frame grows by a large step. Once it no
 *    longer touches the edge it is at its natural size. `PANEL_HEADROOM` is kept
 *    below it so the shrink-to-fit never re-engages the clamp (headroom >
 *    collision margin + anchor gap).
 *  - **Sheet or scrim** (fixed at the viewport's top edge, or covering it).
 *    These are sized by the viewport and have no natural size to converge to
 *    (Drawer, Command's overlay), so the frame gets a minimum stage height.
 *  - Everything else: its border-box bottom.
 */
const STAGE_HEIGHT = 420 // px: floor for a viewport-anchored overlay. Geometry, not styling.
const SETTLE_TOLERANCE = 2 // px: skips sub-pixel changes so reposition/remeasure cannot oscillate
const EDGE = 12 // px: counts as "at the viewport edge"; includes the popper's 10px collision margin
const PANEL_HEADROOM = 24 // px: space under a settled panel so the popper's clamp does not apply
const GROW_STEP = 48 // px: growth per step while a panel is still clamped
const PANEL_CEILING = 800 // px: upper bound for the grow loop, in case content has no natural end

function measure(): number {
  const body = document.body
  let max = body.scrollHeight
  let stage = false
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight

  for (const element of body.querySelectorAll('*')) {
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) continue

    let bottom = rect.bottom
    if (element.getAttribute('data-state') === 'open') {
      const covers =
        rect.width >= viewportWidth - SETTLE_TOLERANCE &&
        rect.height >= viewportHeight - SETTLE_TOLERANCE
      const fixed =
        element.closest('[data-radix-popper-content-wrapper]') !== null ||
        getComputedStyle(element).position === 'fixed' ||
        (element.parentElement !== null &&
          getComputedStyle(element.parentElement).position === 'fixed')

      if (fixed && (covers || rect.top <= EDGE)) {
        stage = true
      } else if (fixed && rect.top > EDGE) {
        bottom += PANEL_HEADROOM
        if (rect.bottom >= viewportHeight - EDGE) {
          bottom = Math.min(viewportHeight + GROW_STEP, PANEL_CEILING)
        }
      }
    }
    if (bottom > max) max = Math.ceil(bottom)
  }

  return stage ? Math.max(max, STAGE_HEIGHT) : max
}

function startAutosize(): void {
  // Opened standalone (debugging a specimen), there is no element to size. A screen's frame has
  // the size the page gave it (`FixtureFrame`'s `screen`).
  const frame = window.frameElement
  if (frame === null || screen) return

  let applied = -1
  let scheduled = false

  const apply = () => {
    const next = measure()
    if (Math.abs(next - applied) <= SETTLE_TOLERANCE) return
    applied = next
    frame.setAttribute('height', String(next))
  }

  const schedule = () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      apply()
    })
  }

  new ResizeObserver(schedule).observe(document.body)
  // Portals mount as body children after their own layout effects, and overlay
  // state changes arrive as `data-state` writes. Neither resizes `<body>`.
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-state', 'style', 'class'],
  })
  // Enter animations translate and scale, and rects include the transform, so
  // the final box is known only when the animation ends.
  document.addEventListener('animationend', schedule, true)
  document.addEventListener('transitionend', schedule, true)
  window.addEventListener('load', schedule)
  schedule()
}

const componentName = params.get('component') ?? ''
const rawEntry = params.get('entry')
const entryIndex = rawEntry === null || rawEntry === '' ? -1 : Number(rawEntry)
const screen = params.get('screen') === '1'
const fixture = GALLERIES.find((states) => states.component === componentName)
const entry = Number.isInteger(entryIndex) ? fixture?.entries[entryIndex] : undefined
/** An address that names a gallery and no entry draws the whole gallery (`Gallery`). */
const gallery = rawEntry === null ? fixture : undefined

document.title =
  gallery !== undefined
    ? `${componentName} — Polymorph`
    : entry === undefined
      ? 'Fixture — Polymorph'
      : `${componentName} — ${entry.name} — Polymorph`

/* -------------------------------------------------------------------------- */
/* A look sent by the parent                                                  */
/* -------------------------------------------------------------------------- */

/** The look the frame wears, and a count that changes when the icons do, so the gallery redraws. */
let worn: { message: LookMessage; icons: number } | null = null
const lookListeners = new Set<() => void>()
const subscribeLook = (listener: () => void) => {
  lookListeners.add(listener)
  return () => lookListeners.delete(listener)
}
const lookNow = () => worn

let lookSheet: HTMLStyleElement | null = null
const addedFaces = new Set<string>()
let iconText = ''
let definedIcons = new Set<string>()

/** Sends the parent an answer. Only the parent hears it, at this document's own origin. */
const answer = (message: LookAnswer) => window.parent.postMessage(message, window.location.origin)

/** Loads a look's fonts: a family the site ships by its loader, a project's file from its bytes. */
function loadLookFonts(message: LookMessage): void {
  for (const font of message.fonts) {
    if (font.bytes === undefined) {
      try {
        FAMILY_LOADERS[font.family]?.().catch(() => {})
      } catch {
        // A loader that cannot start leaves the family's fallback, as a failed load does.
      }
      continue
    }
    const key = `${font.family}|${font.weight ?? ''}|${font.style ?? ''}|${font.bytes.byteLength}`
    if (addedFaces.has(key)) continue
    addedFaces.add(key)
    const face = new FontFace(font.family, new Uint8Array(font.bytes), {
      ...(font.weight === undefined ? {} : { weight: font.weight }),
      ...(font.style === undefined ? {} : { style: font.style }),
      display: 'swap',
    })
    document.fonts.add(face)
    face.load().catch(() => {})
  }
}

/** Wears a look: its theme sheet, its pairing and mode on `<html>`, its fonts and its icons. */
function wear(message: LookMessage): void {
  const names = Object.keys(message.icons)
  // The brand set keeps a drawing once it is defined, so an icon the project no longer holds goes
  // only with the document. The parent sends the look again once the new document is ready.
  if ([...definedIcons].some((name) => !names.includes(name))) {
    window.location.reload()
    return
  }
  const text = JSON.stringify(message.icons)
  const icons = worn?.icons ?? 0
  const changed = text !== iconText
  if (changed) {
    iconText = text
    definedIcons = new Set(names)
    defineIcons(message.icons)
  }
  if (lookSheet === null) {
    lookSheet = document.createElement('style')
    lookSheet.dataset.look = ''
    document.head.append(lookSheet)
  }
  if (lookSheet.textContent !== message.themeCSS) lookSheet.textContent = message.themeCSS
  const html = document.documentElement
  html.setAttribute(DATA_ATTRS.system, message.pairing.system)
  html.setAttribute(DATA_ATTRS.palette, message.pairing.palette)
  html.setAttribute(DATA_ATTRS.mode, message.mode)
  loadLookFonts(message)
  worn = { message, icons: changed ? icons + 1 : icons }
  for (const listener of lookListeners) listener()
}

/** Listens for its parent's looks and says it is ready. A frame with no parent has none to wait for. */
function listenForLooks(): void {
  if (window.parent === window) return
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const read = readLook(event.data)
    if ('refusal' in read) {
      answer({ protocol: LOOK_PROTOCOL, kind: 'refused', id: read.id, reason: read.refusal })
      return
    }
    wear(read.message)
  })
  answer({ protocol: LOOK_PROTOCOL, kind: 'ready' })
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/** The gallery in the look its parent sent, and the answer once the look has settled. */
function LookHost({ states }: { states: ComponentStates }) {
  const current = useSyncExternalStore(subscribeLook, lookNow, lookNow)
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (current === null || root.current === null) return
    return holdForced(document, root.current, current.message.force ?? null)
  }, [current])
  useEffect(() => {
    if (current === null) return
    let live = true
    void (async () => {
      await nextFrame()
      await document.fonts.ready
      await nextFrame()
      if (live) {
        answer({
          protocol: LOOK_PROTOCOL,
          kind: 'drawn',
          id: current.message.id,
          height: measure(),
        })
      }
    })()
    return () => {
      live = false
    }
  }, [current])
  if (current === null) return null
  const { match } = current.message
  const only =
    match === undefined
      ? undefined
      : matchingEntries(
          states.entries.map((entry) => entry.name),
          match,
        )
  return (
    <div ref={root}>
      <Gallery
        key={current.icons}
        states={states}
        untitled
        {...(only === undefined ? {} : { only })}
      />
    </div>
  )
}

function FrameHost() {
  if (gallery !== undefined && LOOK) return <LookHost states={gallery} />
  if (gallery !== undefined) return <Gallery states={gallery} />
  if (entry === undefined) {
    return (
      <Text size="sm" tone="secondary">
        No such fixture entry. The component page composes this URL from the gallery it renders, so
        a frame and a page from different builds is the usual reason.
      </Text>
    )
  }

  // The same immediate wrapper the live page gives an entry (a plain div inside
  // a Stack), plus the padding step the Card provides on the page. Without it, a
  // focus ring that a system draws outside a part's edge is clipped by the
  // document boundary.
  // A screen fills the frame's window, so it has no padding around it.
  if (screen) return entry.render()
  return (
    <Stack p={3}>
      <div>{entry.render()}</div>
    </Stack>
  )
}

guardEmbeddedFocus()
if (LOOK) listenForLooks()
else watchPairing()
startAutosize()

const root = document.getElementById('root')
if (!root) throw new Error('docs frame: #root missing from frame.html')

createRoot(root).render(
  <StrictMode>
    <FrameHost />
  </StrictMode>,
)
