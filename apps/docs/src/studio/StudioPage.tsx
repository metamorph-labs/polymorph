import { toast, Toaster } from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import { loadSystemFonts } from '../fonts'
import { OverlayPanel } from '../harness/studio/OverlayPanel'
import { StudioLayout, useOnePanelAtATime } from '../harness/studio/StudioLayout'
import { useMeta } from '../meta'
import { REGISTRY } from '../registry'
import { DEFAULT_SYSTEM, findSystem } from '../themes'
import { CanvasArea } from './canvas/CanvasArea'
import { CanvasInspector } from './canvas/CanvasInspector'
import { CANVAS_COMMANDS } from './canvas/commands'
import { withFrames } from './canvas/framing'
import { frameBox } from './canvas/geometry'
import { showOnCanvas } from './canvas/run'
import { liveCanvasSelection } from './canvas/selection'
import { canvasSpace } from './canvas/space'
import { StudioDesign } from './design/StudioDesign'
import { StudioExport } from './export/StudioExport'
import { Inspector } from './inspector/Inspector'
import { StudioPreview } from './preview/StudioPreview'
import { liveSelection } from './screen/layers'
import { SystemSheet } from './sheet/SystemSheet'
import { dispatchThroughBlocks } from './blocks/dispatch'
import { PAGE_COMMANDS } from './shell/commands'
import { BrowserSupportDialog, KeysDialog } from './shell/HelpDialogs'
import { HistoryPanel } from './shell/HistoryPanel'
import { commandFor } from './shell/keys'
import { LinkDialog } from './shell/LinkDialog'
import { NewProjectDialog } from './shell/NewProjectDialog'
import { OpenDialog } from './shell/OpenDialog'
import { OutsideChangesDialog } from './shell/OutsideChangesDialog'
import { designShown, inspectorShown, withPanel } from './shell/panels'
import {
  type CanvasSlot,
  type DesignSlot,
  type PreviewSlot,
  type StudioSlotProps,
} from './shell/slots'
import { StartPanel } from './shell/StartPanel'
import { StartView } from './shell/StartView'
import { StudioBar } from './shell/StudioBar'
import {
  StudioProvider,
  useProjectState,
  useSession,
  useView,
  type Dispatch,
} from './state/context'
import { createSession, type Notice, type Session } from './state/session'
import { deviceWidth, type StudioView } from './state/view-store'
import { DEVICES } from '../harness/studio/ScreenFrame'

/**
 * Studio: where a designer makes their product's own design system and designs its screens with
 * it, in the browser (`docs/studio.md`). The page is reached at `/studio` and is a chunk of its
 * own, so no other page of the site loads it (`pages.ts`).
 *
 * The page is composed from members. What no member can be, the canvas, the panels that float
 * over it and the frame that holds them, is in `src/harness/studio/`, whose README names each
 * piece and the rules it keeps. The open project and where it is kept are the session's
 * (`state/session.ts`); what a person is looking at is the view store's (`state/view-store.ts`).
 */

/**
 * The pairing Studio's own interface wears: the site's default system with that system's own
 * palette, whatever look the site has been switched to. A project's screens wear the project's
 * system, never this one.
 */
export const STUDIO_PAIRING = {
  system: DEFAULT_SYSTEM,
  palette: findSystem(DEFAULT_SYSTEM).defaultPalette,
}

/** Shows a message from the session as a toast. */
export const showNotice = (notice: Notice) =>
  toast({
    tone: notice.tone,
    title: notice.title,
    ...(notice.description === undefined ? {} : { description: notice.description }),
  })

export interface StudioPageProps {
  /** What the design panel holds while a project is open. */
  design?: DesignSlot
  /** What the Canvas area shows while a project is open. */
  canvas?: CanvasSlot
  /** What the area under the bar shows while a project is open. */
  preview?: PreviewSlot
  /** The session, for a test that hands in its own storage; a new one with the browser's own unless given. */
  session?: Session
}

export function StudioPage({ design, canvas, preview, session: given }: StudioPageProps) {
  useMeta({
    title: 'Studio',
    description:
      'Make your product’s own design system and design its screens with it, right in your browser. Every screen follows the system you set.',
  })

  // The fonts of the system the page wears. The site loads the fonts of the system on `<html>`,
  // and this one is drawn in a scope of its own.
  useEffect(() => {
    loadSystemFonts(STUDIO_PAIRING.system)
  }, [])

  const [session] = useState(
    () =>
      given ?? createSession({ registry: REGISTRY, version: REGISTRY.version, notify: showNotice }),
  )
  useEffect(() => {
    void session.start()
    return () => void session.close()
  }, [session])

  return (
    <StudioProvider session={session} registry={REGISTRY}>
      <Studio
        design={design ?? StudioDesign}
        canvas={canvas ?? CanvasArea}
        preview={preview ?? StudioPreview}
      />
      <Toaster />
    </StudioProvider>
  )
}

/** The page inside the provider, which reads the stores. */
function Studio({
  design: Design,
  canvas: CanvasShown,
  preview: Preview,
}: {
  design: DesignSlot
  canvas: CanvasSlot
  preview: PreviewSlot
}) {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const [dialog, setDialog] = useState<'new' | 'open' | 'export' | 'browsers' | 'keys' | null>(null)
  const show = (name: typeof dialog) => () => setDialog(name)
  const shown = (name: typeof dialog) => (open: boolean) => setDialog(open ? name : null)

  const slot: StudioSlotProps | null =
    state.project === null
      ? null
      : {
          project: state.project,
          writable: state.writable,
          // An edit to an element of a placed block is made in the block (`blocks/dispatch.ts`),
          // and a screen added anywhere gets a frame on the canvas in the same step.
          dispatch: framing(
            state.project,
            view,
            session.view.set,
            dispatchThroughBlocks(state.project, REGISTRY, session.store.dispatch),
          ),
          view,
          setView: session.view.set,
          registry: REGISTRY,
        }
  const latest = useRef(slot)
  useEffect(() => {
    latest.current = slot
  })

  // The project's keys, from anywhere on the page but a dialog, then the page's other commands
  // (`shell/commands.ts`) for a key no part of the page took.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const inDialog =
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="alertdialog"]') !== null
      const command = commandFor(event, event.target)
      if (command !== null) {
        if (inDialog && command !== 'save') return
        event.preventDefault()
        if (command === 'save') void session.save()
        else if (command === 'undo') session.store.undo()
        else session.store.redo()
        return
      }
      const open = latest.current
      if (inDialog || event.defaultPrevented || open === null) return
      // The canvas has keys of its own, which act on what is selected there (`canvas/commands.ts`).
      const commands = open.view.area === 'canvas' ? CANVAS_COMMANDS : PAGE_COMMANDS
      if (commands.some((each) => each.run(event, event.target, open))) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session])

  // What is selected or under the pointer leaves the view once the screen on show no longer
  // holds it: after an undo, a redo, a change made outside Studio, or another screen shown.
  useEffect(() => {
    if (state.project === null) return
    const selection = liveSelection(state.project, view)
    // An element inside a placed block (`<placement>/<element>`) is held through its placement.
    const hoverGone =
      view.hover !== null &&
      liveSelection(state.project, { screen: view.screen, selection: [view.hover] }).length === 0
    const canvasSelection = liveCanvasSelection(state.project, view.canvasSelection)
    if (selection === view.selection && !hoverGone && canvasSelection === view.canvasSelection) {
      return
    }
    session.view.set({
      ...(selection === view.selection ? {} : { selection }),
      ...(hoverGone ? { hover: null } : {}),
      ...(canvasSelection === view.canvasSelection ? {} : { canvasSelection }),
    })
  }, [state.project, view, session])

  // A project that opens replaces the view the person was in, and the control they pressed may
  // be gone with it. Focus then goes to the first project command, so the keyboard is not lost.
  const hadProject = useRef(false)
  const hasProject = state.project !== null
  useEffect(() => {
    if (hasProject === hadProject.current) return
    hadProject.current = hasProject
    const timer = window.setTimeout(() => {
      if (document.activeElement !== document.body && document.activeElement !== null) return
      shownCommands()[0]?.focus()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [hasProject])

  return (
    <>
      <StudioLayout
        pairing={STUDIO_PAIRING}
        bar={
          <StudioBar
            onNew={show('new')}
            onOpen={show('open')}
            onExport={show('export')}
            onBrowserSupport={show('browsers')}
            onKeys={show('keys')}
          />
        }
      >
        {slot === null ? (
          <StartView onNew={show('new')} onOpen={show('open')} />
        ) : (
          <>
            {slot.view.area === 'canvas' ? (
              <CanvasShown {...slot} />
            ) : slot.view.area === 'sheet' ? (
              <SystemSheet {...slot} />
            ) : (
              <Preview {...slot} />
            )}
            <Panels slot={slot} design={Design} />
          </>
        )}
      </StudioLayout>
      <NewProjectDialog open={dialog === 'new'} onOpenChange={shown('new')} />
      <OpenDialog open={dialog === 'open'} onOpenChange={shown('open')} />
      <StudioExport open={dialog === 'export'} onOpenChange={shown('export')} />
      <BrowserSupportDialog open={dialog === 'browsers'} onOpenChange={shown('browsers')} />
      <KeysDialog open={dialog === 'keys'} onOpenChange={shown('keys')} />
      <OutsideChangesDialog />
      <LinkDialog />
    </>
  )
}

/**
 * A dispatch that gives each screen it adds a frame on the canvas, in the same step, at the size of
 * the device on show (`canvas/framing.ts`). Those frames become the canvas's selection, and the
 * canvas, when it is on show, brings them into view.
 */
function framing(
  project: NonNullable<StudioSlotProps['project']>,
  view: StudioView,
  setView: StudioSlotProps['setView'],
  dispatch: Dispatch,
): Dispatch {
  return (ops, details) => {
    const width = deviceWidth(view.device)
    const named = Object.values(DEVICES).find((device) => device.width === width)
    const size = { width, height: named?.height ?? DEVICES.desktop.height }
    const framed = withFrames(project, ops, size, canvasSpace(project))
    const result = dispatch(framed, details)
    if (result.ok && framed !== ops) {
      const added = framed.flatMap((op) =>
        op.type === 'frame.add' && !ops.includes(op) ? [op.frame] : [],
      )
      setView({ canvasSelection: added.map((frame) => frame.id) })
      showOnCanvas({ setView }, added.map(frameBox))
    }
    return result
  }
}

/**
 * The project commands a person can see: the bar's Toolbar draws a command that does not fit
 * hidden, in its more control's menu, and the more control is the last of these.
 */
function shownCommands(): HTMLElement[] {
  const toolbar = document.querySelector('[role="toolbar"][aria-label="Project"]')
  return [...(toolbar?.querySelectorAll<HTMLElement>('button') ?? [])].filter(
    (button) => button.closest('[data-overflowed]') === null,
  )
}

/**
 * The bar's History command, or the Toolbar's more control while History is folded into it: where
 * focus goes when the history panel it was in is closed.
 */
function historyCommand(): HTMLElement | undefined {
  const shown = shownCommands()
  return shown.find((button) => button.textContent === 'History') ?? shown.at(-1)
}

/**
 * The design panel at the start edge, and at the end edge the inspector or, while it is open, the
 * history in its place. The design panel shows the screen on show or the system, and folds to its
 * header, as the inspector does. The history panel draws nothing while it is closed, because the
 * bar's History command opens it. Where the space holds one panel at a time, the inspector is
 * drawn in the design panel under the layers, and opening the design panel or the history closes
 * the other (`shell/panels.ts`).
 */
function Panels({ slot, design: Design }: { slot: StudioSlotProps; design: DesignSlot }) {
  const session = useSession()
  const view = useView()
  const onePanel = useOnePanelAtATime()
  const { panels } = view

  // Closing the history from inside it hides the control that closed it, so focus goes to the
  // command that opens it again.
  const historyOpen = useRef(panels.history)
  useEffect(() => {
    const closed = historyOpen.current && !panels.history
    historyOpen.current = panels.history
    if (!closed) return
    const active = document.activeElement
    if (active === null || active === document.body || active.closest('[hidden]') !== null) {
      historyCommand()?.focus()
    }
  }, [panels.history])

  return (
    <>
      <OverlayPanel
        title="Design"
        collapseLabel="Hide the design panel"
        expandLabel="Show the design panel"
        resizeLabel="Resize the design panel"
        hidden={!designShown(panels, onePanel)}
        collapsed={!panels.design}
        onCollapsedChange={(collapsed) =>
          session.view.set({ panels: withPanel(panels, 'design', !collapsed, onePanel) })
        }
      >
        <StartPanel {...slot} design={Design} inspector={onePanel} />
      </OverlayPanel>
      <OverlayPanel
        edge="end"
        title="Inspector"
        collapseLabel="Hide the inspector"
        expandLabel="Show the inspector"
        resizeLabel="Resize the inspector"
        hidden={!inspectorShown(panels, onePanel, view.area)}
        collapsed={!panels.inspector}
        onCollapsedChange={(collapsed) =>
          session.view.set({ panels: withPanel(panels, 'inspector', !collapsed, onePanel) })
        }
      >
        {view.area === 'canvas' ? <CanvasInspector {...slot} /> : <Inspector {...slot} />}
      </OverlayPanel>
      <OverlayPanel
        edge="end"
        title="History"
        collapseLabel="Hide the history"
        expandLabel="Show the history"
        resizeLabel="Resize the history panel"
        hidden={!panels.history}
        collapsed={false}
        onCollapsedChange={(collapsed) =>
          session.view.set({ panels: withPanel(panels, 'history', !collapsed, onePanel) })
        }
      >
        <HistoryPanel />
      </OverlayPanel>
    </>
  )
}
