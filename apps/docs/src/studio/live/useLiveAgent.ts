import { useEffect, useMemo, useRef } from 'react'

import { useDispatch, useProjectState, useSession, useView, type Dispatch } from '../state/context'
import { answer, liveView } from './answers'
import { sendView, setResponder, useLive } from './store'

/** How long Studio waits for the view to settle before it tells the agent, in milliseconds. */
const SETTLE = 150

export interface UseLiveAgentOptions {
  /**
   * The dispatch the agent's groups take. The page passes the one it hands its parts, so a screen
   * the agent adds gets its frame on the canvas and an edit inside a placed block is made in the
   * block, as a designer's would be. The project store's own when left out.
   */
  dispatch?: Dispatch
}

/**
 * Answers a connected agent and tells it what Studio shows. Studio's page calls it once. While
 * no agent is connected it sends nothing; a request is answered only over a connection the
 * designer made with the Connect dialog.
 */
export function useLiveAgent(options: UseLiveAgentOptions = {}): void {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const own = useDispatch()
  const { status } = useLive()

  const dispatch = useRef<Dispatch>(options.dispatch ?? own)
  useEffect(() => {
    dispatch.current = options.dispatch ?? own
  })

  useEffect(() => {
    setResponder((agent, request) =>
      answer(agent, request, {
        dispatch: (ops, details) => dispatch.current(ops, details),
        current: () => session.store.getSnapshot(),
      }),
    )
    return () => setResponder(null)
  }, [session])

  const { project, revision, writable } = state
  const { area, screen, state: shownState, selection, canvasSelection } = view
  const shown = useMemo(
    () =>
      liveView(
        { project, revision, writable },
        { area, screen, state: shownState, selection, canvasSelection },
      ),
    [project, revision, writable, area, screen, shownState, selection, canvasSelection],
  )
  // The text stands for the view: a new object with the same content sends nothing new.
  const key = JSON.stringify(shown)
  const latest = useRef(shown)
  useEffect(() => {
    latest.current = shown
  })
  const connected = status.kind === 'connected'

  useEffect(() => {
    if (!connected) return
    const timer = window.setTimeout(() => sendView(latest.current), SETTLE)
    return () => window.clearTimeout(timer)
  }, [connected, key])
}
