import { toast, Toaster } from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import { loadSystemFonts } from '../fonts'
import { OverlayPanel } from '../harness/studio/OverlayPanel'
import { StudioLayout } from '../harness/studio/StudioLayout'
import { useMeta } from '../meta'
import { REGISTRY } from '../registry'
import { DEFAULT_SYSTEM, findSystem } from '../themes'
import { StudioDesign } from './design/StudioDesign'
import { StudioPreview } from './preview/StudioPreview'
import { BrowserSupportDialog, KeysDialog } from './shell/HelpDialogs'
import { HistoryPanel } from './shell/HistoryPanel'
import { commandFor } from './shell/keys'
import { LinkDialog } from './shell/LinkDialog'
import { NewProjectDialog } from './shell/NewProjectDialog'
import { OpenDialog } from './shell/OpenDialog'
import { OutsideChangesDialog } from './shell/OutsideChangesDialog'
import { type DesignSlot, type PreviewSlot, type StudioSlotProps } from './shell/slots'
import { StartView } from './shell/StartView'
import { StudioBar } from './shell/StudioBar'
import { StudioProvider, useProjectState, useSession, useView } from './state/context'
import { createSession, type Notice, type Session } from './state/session'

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
  /** What the area under the bar shows while a project is open. */
  preview?: PreviewSlot
  /** The session, for a test that hands in its own storage; a new one with the browser's own unless given. */
  session?: Session
}

export function StudioPage({ design, preview, session: given }: StudioPageProps) {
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
      <Studio design={design ?? StudioDesign} preview={preview ?? StudioPreview} />
      <Toaster />
    </StudioProvider>
  )
}

/** The page inside the provider, which reads the stores. */
function Studio({
  design: Design,
  preview: Preview,
}: {
  design: DesignSlot
  preview: PreviewSlot
}) {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const [dialog, setDialog] = useState<'new' | 'open' | 'browsers' | 'keys' | null>(null)
  const show = (name: typeof dialog) => () => setDialog(name)
  const shown = (name: typeof dialog) => (open: boolean) => setDialog(open ? name : null)

  // The project's keys, from anywhere on the page but a dialog.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const command = commandFor(event, event.target)
      if (command === null) return
      const inDialog =
        event.target instanceof Element &&
        event.target.closest('[role="dialog"], [role="alertdialog"]') !== null
      if (inDialog && command !== 'save') return
      event.preventDefault()
      if (command === 'save') void session.save()
      else if (command === 'undo') session.store.undo()
      else session.store.redo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [session])

  // A project that opens replaces the view the person was in, and the control they pressed may
  // be gone with it. Focus then goes to the first project command, so the keyboard is not lost.
  const hadProject = useRef(false)
  const hasProject = state.project !== null
  useEffect(() => {
    if (hasProject === hadProject.current) return
    hadProject.current = hasProject
    const timer = window.setTimeout(() => {
      if (document.activeElement !== document.body && document.activeElement !== null) return
      document.querySelector<HTMLElement>('[role="toolbar"][aria-label="Project"] button')?.focus()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [hasProject])

  const slot: StudioSlotProps | null =
    state.project === null
      ? null
      : {
          project: state.project,
          writable: state.writable,
          dispatch: session.store.dispatch,
          view,
          setView: session.view.set,
          registry: REGISTRY,
        }

  return (
    <>
      <StudioLayout
        pairing={STUDIO_PAIRING}
        bar={
          <StudioBar
            onNew={show('new')}
            onOpen={show('open')}
            onBrowserSupport={show('browsers')}
            onKeys={show('keys')}
          />
        }
      >
        {slot === null ? (
          <StartView onNew={show('new')} onOpen={show('open')} />
        ) : (
          <>
            <Preview {...slot} />
            <OverlayPanel
              title="Design"
              collapseLabel="Hide the design panel"
              expandLabel="Show the design panel"
              resizeLabel="Resize the design panel"
              collapsed={!view.panels.design}
              onCollapsedChange={(collapsed) =>
                session.view.set({ panels: { ...view.panels, design: !collapsed } })
              }
            >
              <Design {...slot} />
            </OverlayPanel>
            <OverlayPanel
              edge="end"
              title="History"
              collapseLabel="Hide the history"
              expandLabel="Show the history"
              resizeLabel="Resize the history panel"
              collapsed={!view.panels.history}
              onCollapsedChange={(collapsed) =>
                session.view.set({ panels: { ...view.panels, history: !collapsed } })
              }
            >
              <HistoryPanel />
            </OverlayPanel>
          </>
        )}
      </StudioLayout>
      <NewProjectDialog open={dialog === 'new'} onOpenChange={shown('new')} />
      <OpenDialog open={dialog === 'open'} onOpenChange={shown('open')} />
      <BrowserSupportDialog open={dialog === 'browsers'} onOpenChange={shown('browsers')} />
      <KeysDialog open={dialog === 'keys'} onOpenChange={shown('keys')} />
      <OutsideChangesDialog />
      <LinkDialog />
    </>
  )
}
