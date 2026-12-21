import {
  FONT_ROLES,
  fontSlot,
  gallerySlug,
  setMode,
  setMotionTemperament,
  setPalette,
  setSystem,
} from '@polymorph/engine'
import { measureLayout, type Measurement } from '@polymorph/engine/testing'
import { ScreenDrawing } from '@polymorph/react/screen'
import { TooltipProvider } from '@polymorph/react-ui'
import type { Fill } from '@polymorph/screen'
import { VOCABULARY } from '@polymorph/screen/vocabulary'
import { createScreen, type ScreenOptions } from '@polymorph/screen/walk'
import type { ScreenSpec } from '@polymorph/spec/schema'
import { createRoot, type Root } from 'react-dom/client'

import { FAMILY_LOADERS } from '../fonts'
import { ensurePairing, installThemes, SYSTEMS } from '../themes'
import { addressOf, drawFault, EVERY_MEMBER, MEMBERS, resolveComponent } from './draw'
import { drawnData, expandScreen, expandTree } from './expand'
import { startFrame } from './frame'

/**
 * The screen page: a document that draws one screen spec and measures it.
 *
 * The MCP tool `render_screen` (`docs/tooling.md`) loads this page in a browser it drives, asks
 * it to draw a spec under a pairing, and then asks for the layout faults and takes the pictures.
 * The page has no route, toolbar or registry of its own. What it draws is in the request (the
 * spec, the pairing and the data), and what the spec's names mean is the run-time core's
 * vocabulary table, which `pnpm registry` writes from the same registry the server reads.
 *
 * The spec is drawn by the run-time renderer (`@polymorph/react/screen`) with the real
 * vocabulary (`draw.tsx`), so the picture is of the members a person will get. A binding is filled instead of being shown as a placeholder: with the request's data
 * where it has some, and otherwise with a sample of the input's type. A callback answers by its
 * declared type. The run-time core fills them (`@polymorph/screen`), and says how it filled each
 * one (`Fill`).
 *
 * The page talks through one object on `window`, because the tool calls it from outside the
 * document. Everything that crosses is JSON.
 *
 * The same page is Studio's screen frame when it has a parent window: Studio draws it in a
 * sandboxed `<iframe>` and talks to it by `postMessage` (`frame.tsx`, `protocol.ts`). A frame is
 * sent its theme sheet, so it installs none of the site's pairings and offers no `window` object.
 */

/** A member's name, as the request lists the server's registry. */
interface MemberName {
  name: string
}

export interface DrawRequest {
  /** A spec the tool has already checked with `validateSpec`. */
  spec: ScreenSpec
  /**
   * The members of the server's registry. A layout fault names the member a screen's author
   * wrote, by these names.
   */
  members: MemberName[]
  system: string
  palette: string
  mode: 'light' | 'dark'
  /** JSON values by input name. An input with none is sampled from its type. */
  data: Record<string, unknown>
  /** The design project's blocks, by id, for a spec that places them (`$block`). */
  blocks?: ScreenOptions['blocks']
  /** The text each of the design project's assets is drawn as, by id (`$asset`). */
  assets?: ScreenOptions['assets']
  /**
   * The state to draw a spec with states in, by its id: the first the spec declares when absent.
   * Its data fills each input `data` leaves out.
   */
  state?: string
  /**
   * The font families to load, for a system that is not shipped: the tool installs its block
   * before the first drawing, and the page knows its fonts only from here.
   */
  fonts?: string[]
}

export interface DrawReport {
  /** How each declared input was filled. */
  fills: Fill[]
  /** Each element that threw while it rendered. It shows as a fault chip in the picture. */
  failures: { path: string; component: string; message: string }[]
}

export interface ScreenPage {
  /** Draws a spec, and resolves when fonts and layout have settled. */
  draw: (request: DrawRequest) => Promise<DrawReport>
  /**
   * The layout faults of what is drawn, at the window's current size. It resolves after it has
   * moved keyboard focus through every control and put focus back.
   */
  measure: () => Promise<Measurement>
}

declare global {
  interface Window {
    polymorphScreen?: ScreenPage
  }
}

/** Whether the page is drawn inside another window: Studio's screen frame. */
const framed = window.parent !== window

// Supplies the theme values and the eager pairings before anything is drawn, as the site's
// `main.tsx` does.
if (!framed) installThemes()

const container = document.getElementById('root')
if (!container) throw new Error('screen: #root missing from screen.html')

let root: Root | null = null
let memberNames: Record<string, string> = {}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * Loads the `@font-face` rules of a system's families and waits for them. `../fonts.ts` starts
 * the same loads from the `data-system` attribute and does not wait, which is right for an app
 * and wrong for a picture: text measured in a fallback face has a different width. A system that
 * is not shipped has its families `named` by the request.
 */
async function loadFonts(systemName: string, named?: string[]): Promise<void> {
  const system = SYSTEMS.find((candidate) => candidate.name === systemName)
  const families = new Set(
    named ?? (system ? FONT_ROLES.map((role) => fontSlot(system.fonts, role).family) : []),
  )
  // A family that fails to load leaves its fallback stack, and the failed request is reported
  // by the tool, which sees every request the page makes.
  await Promise.all([...families].map((family) => FAMILY_LOADERS[family]?.().catch(() => {})))
}

/**
 * Waits for the drawn screen to stop changing. A face starts loading when layout first needs it,
 * so the wait is for a frame, then for the faces, then for the layout the faces changed.
 */
async function settled(): Promise<void> {
  await frame()
  await document.fonts.ready
  await frame()
  await document.fonts.ready
  await frame()
}

async function draw(request: DrawRequest): Promise<DrawReport> {
  const { spec, members, system, palette, mode, data, fonts, blocks, assets, state } = request

  // A fresh root for each drawing, so no member keeps state from the one before.
  root?.unmount()
  root = createRoot(container as HTMLElement)
  window.scrollTo(0, 0)

  // The pairing's block is installed before either attribute names it, so no frame is unstyled.
  ensurePairing(system, palette)
  setSystem(system)
  setPalette(palette)
  setMode(mode)
  // A picture is one frame. With motion off, that frame is the settled state and not a member
  // halfway through its entrance.
  setMotionTemperament('none')
  await loadFonts(system, fonts)

  memberNames = Object.fromEntries(members.map((member) => [gallerySlug(member.name), member.name]))

  const failures: DrawReport['failures'] = []
  // The state's data decides each list and each choice before the walk reads the screen, which
  // draws neither (`expand.ts`), as Studio's frame does.
  const values = drawnData(spec as unknown as Record<string, unknown>, state, data)
  const screen = createScreen({
    document: expandScreen(
      spec as unknown as Record<string, unknown>,
      values,
    ) as unknown as typeof spec,
    vocabulary: VOCABULARY,
    data,
    fill: 'sample',
    members: EVERY_MEMBER,
    ...(blocks === undefined
      ? {}
      : {
          blocks: Object.fromEntries(
            Object.entries(blocks).map(([block, drawn]) => [
              block,
              { ...drawn, root: expandTree(drawn.root, values) },
            ]),
          ) as typeof blocks,
        }),
    ...(assets === undefined ? {} : { assets }),
    ...(state === undefined ? {} : { state }),
  })
  // The renderer reports an element it could not draw. One that threw is a failure of the
  // picture. One the React vocabulary has no component for (Toast, which React calls as
  // `toast()`) is drawn as its fault chip, and is not one that threw.
  const fail = screen.fail
  screen.fail = (fault) => {
    if (fault.component !== undefined && resolveComponent(fault.component) !== null) {
      failures.push({
        path: addressOf(fault.path),
        component: fault.component,
        message: fault.message,
      })
    }
    fail(fault)
  }

  // The delays of every Tooltip are set once for an app, at its root.
  root.render(
    <TooltipProvider>
      <ScreenDrawing screen={screen} members={MEMBERS} faults="inline" renderFault={drawFault} />
    </TooltipProvider>,
  )
  await settled()

  return { fills: [...screen.fills], failures }
}

if (framed) startFrame(container)
else window.polymorphScreen = { draw, measure: () => measureLayout(memberNames) }
