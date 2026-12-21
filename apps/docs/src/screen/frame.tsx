import { installThemeCSS, setMode, setPalette, setSystem } from '@polymorph/engine'
import { ScreenDrawing } from '@polymorph/react/screen'
import { TooltipProvider } from '@polymorph/react-ui'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen, type ScreenOptions } from '@polymorph/screen/walk'
import { createRoot, type Root } from 'react-dom/client'

import { FAMILY_LOADERS } from '../fonts'
import { assetPath, assetPaths, withAddresses, type AddressedScreen } from './addresses'
import { drawFault, EVERY_MEMBER, MEMBERS } from './draw'
import { startEdit, type Editing } from './edit'
import { drawnData, expandScreen, expandTree } from './expand'
import { measureFit } from './fit'
import { elementOf, layoutOf } from './layout'
import {
  FRAME_PROTOCOL,
  readParentMessage,
  type DrawMessage,
  type FrameAsset,
  type FrameFont,
  type FrameLook,
  type FrameMessage,
  type ParentMessage,
} from './protocol'
import { snapshot, type SentFace } from './snapshot'
import { startViews } from './views'

/**
 * The screen page as a frame: Studio draws a design project's screen in `screen.html` inside an
 * `<iframe sandbox="allow-scripts">` and talks to it by `postMessage` (`protocol.ts`). `main.tsx`
 * starts this when the page has a parent window.
 *
 * The frame's document has an opaque origin. It reads no storage and no cookie, and it fetches
 * only the page's own files, which the server allows to a sandboxed frame (`serve.ts`). Everything
 * it draws arrives in a message: the screen, its blocks, its assets as bytes, the theme sheet of
 * the pairing it wears, and the fonts. It holds no pairing of its own, so nothing it draws is the
 * site's look.
 *
 * Messages are handled one at a time, in the order they came. A `draw` of the screen drawn before
 * updates the drawing in place, so a member keeps what a person typed into it while its spec is
 * edited. A `draw` of another screen starts a fresh drawing. A `patch` swaps the theme sheet and
 * sets the pairing's names and the mode, and draws nothing again. Each is answered once the page
 * has settled: `drawn` or `patched`, with where each element with a lasting id is, and after a
 * draw, `faults`. Once a screen is drawn, the frame says `layout` whenever it moves with no message
 * from Studio, as when an image loads or a panel of the screen opens.
 *
 * An `edit` makes a text editable where it is drawn (`edit.ts`) and is answered with `edited` once
 * the person has finished, which may be long after: the messages after it are handled meanwhile,
 * and a `draw` ends the edit first, keeping what was typed. While a view writes the words again,
 * the edit shows them as written, because the person edits what the screen holds.
 *
 * The views a screen is seen through come with its look (`views.ts`), and a change of view is a
 * patch. While a view makes text larger or words longer, each `drawn`, `patched` and `layout`
 * says which text does not fit (`fit.ts`).
 */

/** A face the frame made from bytes it was sent, by family, weight and style. */
interface MadeFace {
  key: string
  face: FontFace
  sent: SentFace
}

/** An asset's address, and what it was made from. */
interface MadeAddress {
  key: string
  url: string
}

/**
 * The next frame the browser draws, or a tenth of a second, whichever comes first. A browser draws
 * no frames for a frame out of view, as on a canvas panned away from it, and a layout read
 * afterwards is still right, because reading it lays the page out.
 */
const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
    setTimeout(resolve, 100)
  })

/** FNV-1a over every byte, with the length: what tells two files apart without keeping both. */
function fingerprint(bytes: Uint8Array): string {
  let hash = 0x811c9dc5
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193)
  return `${String(bytes.length)}:${(hash >>> 0).toString(36)}`
}

export function startFrame(container: HTMLElement): void {
  const parent = window.parent
  let root: Root | null = null
  let screen: AddressedScreen | null = null
  let drawnScreen: unknown = undefined
  const faces = new Map<string, MadeFace>()
  const addresses = new Map<string, MadeAddress>()
  // The text being edited, if any.
  let editing: Editing | null = null
  // The last drawing Studio was told of, and where its elements were then.
  let shown: { id: number; at: string } | null = null
  const views = startViews()

  const post = (message: FrameMessage) => {
    // The parent's origin is not known to a document with an opaque origin, and nothing the
    // frame says is private: it describes what it was sent.
    parent.postMessage(message, '*')
  }

  /** Starts loading the fonts and returns when they have loaded or failed. */
  const loadFonts = async (fonts: readonly FrameFont[]): Promise<void> => {
    const loads: Promise<unknown>[] = []
    const wanted = new Set<string>()
    for (const font of fonts) {
      if (font.bytes === undefined) {
        // A family the site ships. One it does not ship leaves the slot's fallback stack.
        loads.push(FAMILY_LOADERS[font.family]?.().catch(() => {}) ?? Promise.resolve())
        continue
      }
      const slot = [font.family, font.weight ?? '', font.style ?? ''].join('\u0000')
      wanted.add(slot)
      const key = fingerprint(font.bytes)
      const known = faces.get(slot)
      if (known?.key === key) continue
      if (known !== undefined) document.fonts.delete(known.face)
      const descriptors: FontFaceDescriptors = {}
      if (font.weight !== undefined) descriptors.weight = font.weight
      if (font.style !== undefined) descriptors.style = font.style
      const face = new FontFace(font.family, new Uint8Array(font.bytes), descriptors)
      document.fonts.add(face)
      faces.set(slot, { key, face, sent: { ...font, bytes: font.bytes } })
      loads.push(face.load().catch(() => {}))
    }
    for (const [slot, known] of faces) {
      if (wanted.has(slot)) continue
      document.fonts.delete(known.face)
      faces.delete(slot)
    }
    await Promise.all(loads)
  }

  /** Makes an address for each asset whose bytes are new, and returns the addresses by path. */
  const makeAddresses = (
    assets: Readonly<Record<string, FrameAsset>>,
    stale: string[],
  ): Map<string, string> => {
    const byPath = new Map<string, string>()
    for (const [id, asset] of Object.entries(assets)) {
      const key = `${asset.type}\u0000${fingerprint(asset.bytes)}`
      let made = addresses.get(id)
      if (made?.key !== key) {
        if (made !== undefined) stale.push(made.url)
        made = {
          key,
          url: URL.createObjectURL(new Blob([new Uint8Array(asset.bytes)], { type: asset.type })),
        }
        addresses.set(id, made)
      }
      byPath.set(assetPath(id), made.url)
    }
    for (const [id, made] of addresses) {
      if (Object.hasOwn(assets, id)) continue
      stale.push(made.url)
      addresses.delete(id)
    }
    return byPath
  }

  /** Puts on the look: the sheet, the pairing's names, the mode and the views. */
  const wear = (look: FrameLook) => {
    installThemeCSS(look.themeCSS)
    setSystem(look.pairing.system)
    setPalette(look.pairing.palette)
    setMode(look.mode)
    views.wear(look.views, look)
  }

  /**
   * Waits for the page to stop changing. A face starts loading when layout first needs it, so
   * the wait is for a frame, then for the faces, then for the layout the faces changed.
   */
  const settled = async () => {
    await frame()
    await document.fonts.ready
    await frame()
  }

  /**
   * Where the page is: its size and each element with a lasting id, and the text that does not
   * fit while a view makes text larger or words longer.
   */
  const measured = () => {
    // A stylesheet a member loaded since is answered as the views say before anything is read.
    views.refresh()
    const page = document.documentElement
    return {
      width: page.scrollWidth,
      height: Math.max(page.scrollHeight, page.clientHeight),
      layout: layoutOf(container),
      ...(views.measuring ? { fit: measureFit(container) } : {}),
    }
  }

  /** Tells Studio where the drawing is, unless it is where Studio was last told. */
  const tell = (kind: 'drawn' | 'patched' | 'layout', id: number) => {
    const where = measured()
    const at = JSON.stringify(where)
    if (kind === 'layout' && (shown === null || shown.at === at)) return
    shown = { id, at }
    post({ protocol: FRAME_PROTOCOL, kind, id, ...where })
  }

  // A drawing that moves with no message: an image loads, a panel opens, the frame is resized.
  let moved = false
  const observer = new ResizeObserver(() => {
    if (moved || shown === null) return
    moved = true
    requestAnimationFrame(() => {
      moved = false
      if (shown !== null) tell('layout', shown.id)
    })
  })
  observer.observe(container)
  observer.observe(document.documentElement)

  const draw = async (message: DrawMessage) => {
    // A drawing may change the text being edited, so the edit ends first and keeps what was typed.
    editing?.finish(true)
    wear(message)
    document.documentElement.dir = message.dir
    const fonts = loadFonts(message.fonts)
    const stale: string[] = []
    const byPath = makeAddresses(message.assets, stale)
    // The state's data decides each list and each choice before the walk reads the screen, which
    // draws neither (`expand.ts`).
    const values = drawnData(message.screen, message.state, message.data)
    const blocks = Object.fromEntries(
      Object.entries(message.blocks).map(([block, { root }]) => [
        block,
        { root: expandTree(root, values) },
      ]),
    )
    const options = {
      document: expandScreen(message.screen, values),
      // A block's tree is lowered into the document and walked as the document is, so the walk
      // reads it as it reads anything a document holds, and its shape is not trusted here.
      blocks: blocks as unknown as ScreenOptions['blocks'],
      assets: assetPaths(Object.keys(message.assets)),
      data: message.data ?? {},
    }
    const id = message.screen['id']
    if (screen === null || id === undefined || id !== drawnScreen) {
      // Another screen is a fresh drawing, so no member keeps what it held in the one before.
      root?.unmount()
      root = createRoot(container)
      window.scrollTo(0, 0)
      screen = withAddresses(
        createScreen({
          ...options,
          ...(message.state === undefined ? {} : { state: message.state }),
          vocabulary: VOCABULARY,
          fill: 'sample',
          members: EVERY_MEMBER,
        }),
      )
      screen.setAddresses(byPath)
      // The delays of every Tooltip are set once for an app, at its root.
      root.render(
        <TooltipProvider>
          <ScreenDrawing
            screen={screen}
            members={MEMBERS}
            faults="inline"
            renderFault={drawFault}
          />
        </TooltipProvider>,
      )
    } else {
      screen.update({ ...options, state: message.state })
      screen.setAddresses(byPath)
    }
    drawnScreen = id
    await fonts
    await settled()
    for (const url of stale) URL.revokeObjectURL(url)
    tell('drawn', message.id)
    post({
      protocol: FRAME_PROTOCOL,
      kind: 'faults',
      id: message.id,
      faults: screen.faults.map((fault) =>
        fault.component === undefined
          ? { path: fault.path, message: fault.message }
          : { path: fault.path, message: fault.message, component: fault.component },
      ),
    })
  }

  const handle = async (message: ParentMessage) => {
    switch (message.kind) {
      case 'draw':
        await draw(message)
        return
      case 'patch': {
        wear(message)
        await loadFonts(message.fonts)
        // The new sheet applies at the next style pass, which runs before the next frame is drawn.
        await frame()
        await document.fonts.ready
        tell('patched', message.id)
        return
      }
      case 'edit': {
        editing?.finish(true)
        const words = views.pauseWords()
        const started = startEdit(container, message, (text) => {
          editing = null
          words.resume()
          post({ protocol: FRAME_PROTOCOL, kind: 'edited', id: message.id, text })
        })
        if (started === null) {
          words.resume()
          post({
            protocol: FRAME_PROTOCOL,
            kind: 'refused',
            id: message.id,
            reason: `the element ${message.element} draws no text “${message.text}”`,
          })
          return
        }
        editing = started
        return
      }
      case 'snapshot': {
        const picture = await snapshot([...faces.values()].map((made) => made.sent))
        post({ protocol: FRAME_PROTOCOL, kind: 'snapshot', id: message.id, ...picture })
        return
      }
      case 'read': {
        const element =
          message.element === undefined
            ? document.documentElement
            : elementOf(container, message.element)
        const style = element === null ? null : getComputedStyle(element)
        const values: Record<string, string> = {}
        for (const property of message.properties) {
          Object.defineProperty(values, property, {
            value: style?.getPropertyValue(property).trim() ?? '',
            enumerable: true,
          })
        }
        post({ protocol: FRAME_PROTOCOL, kind: 'values', id: message.id, values })
        return
      }
    }
  }

  // One message at a time, in the order they came.
  let queue: Promise<void> = Promise.resolve()

  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    // The frame takes messages from the window that holds it and from nothing else.
    if (event.source !== parent) return
    const read = readParentMessage(event.data)
    if ('refusal' in read) {
      post({ protocol: FRAME_PROTOCOL, kind: 'refused', id: read.id, reason: read.refusal })
      return
    }
    queue = queue
      .then(() => handle(read.message))
      .catch((error: unknown) => {
        post({
          protocol: FRAME_PROTOCOL,
          kind: 'refused',
          id: read.message.id,
          reason: error instanceof Error ? error.message : String(error),
        })
      })
  })

  post({ protocol: FRAME_PROTOCOL, kind: 'ready' })
}
