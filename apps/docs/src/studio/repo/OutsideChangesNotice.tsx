import { List, Stack, Text, toast } from '@polymorph/react-ui'
import { useEffect, useRef } from 'react'

import { viewFor } from '../handoff/health'
import { useProjectState, useSession } from '../state/context'
import type { OutsideArrival } from '../state/project-store'
import type { Session } from '../state/session'
import type { ChangeLine } from './changes'

/**
 * The notice that tells a change made outside Studio, by an agent, git or another app, once
 * Studio has taken it in: a line for each thing it changed, in a designer's words, each of which
 * shows what it names. It is one toast, updated in place as more changes arrive. It stays until
 * the person closes it, and no other toast pushes it out. While the latest change is still the
 * last step of the history, the notice offers to undo it, which writes Studio's version back to
 * the folder.
 *
 * It draws nothing of its own: place it anywhere inside `StudioProvider`, in a page that draws a
 * `Toaster`.
 */

/** The toast's id, so each change updates the one notice. */
export const OUTSIDE_NOTICE = 'studio-outside-changes'

/** At most this many lines are listed; a last line counts the rest. */
const SHOWN_LINES = 8

/** Shows what a line names: the element on its screen, the screen, or the system. */
function show(session: Session, line: ChangeLine) {
  const project = session.store.getSnapshot().project
  if (project === null) return
  const change = viewFor(project, session.view.getSnapshot(), line.target)
  if (change !== null) session.view.set(change)
}

/** The lines of the changes the notice tells, the latest first. */
function ChangeLines({ arrivals, session }: { arrivals: OutsideArrival[]; session: Session }) {
  const lines = arrivals.flatMap((arrival) => arrival.lines)
  const shown = lines.slice(0, SHOWN_LINES)
  const rest = lines.length - shown.length
  return (
    <Stack gap={2}>
      <List label="What changed outside Studio">
        {shown.map((line, index) => (
          <List.Item
            key={`${line.key} ${String(index)}`}
            title={line.title}
            {...(line.where === undefined ? {} : { description: line.where })}
            {...(line.target.kind === 'none' ? {} : { onSelect: () => show(session, line) })}
          />
        ))}
      </List>
      {rest > 0 ? (
        <Text size="sm" tone="secondary">
          {`And ${String(rest)} more. Each change is a step in History.`}
        </Text>
      ) : null}
    </Stack>
  )
}

export function OutsideChangesNotice(): null {
  const session = useSession()
  const { arrived, place, history } = useProjectState()
  /** The changes the notice tells, the latest first, until the person closes it. */
  const arrivals = useRef<OutsideArrival[]>([])
  /** Every change the notice has told, so a closed notice does not come back for one of them. */
  const told = useRef(new Set<string>())
  const latest = history.past.at(-1)?.id

  useEffect(() => {
    // A project opened or closed: what the notice told belongs to the project before.
    if (arrived === null) {
      if (arrivals.current.length > 0) toast.dismiss(OUTSIDE_NOTICE)
      arrivals.current = []
      told.current.clear()
      return
    }
    if (!told.current.has(arrived.step)) {
      told.current.add(arrived.step)
      arrivals.current = [arrived, ...arrivals.current]
    }
    // Closed by the person: a later change raises it again, a later edit does not.
    if (arrivals.current.length === 0) return
    const shown = arrivals.current
    const where = place.kind === 'folder' ? place.name : 'the folder'
    const undoable = shown.length === 1 && latest === arrived.step
    toast({
      id: OUTSIDE_NOTICE,
      tone: 'info',
      title: shown.some((arrival) => arrival.answered)
        ? 'Changed outside Studio, with your choices'
        : 'Changed outside Studio',
      description: `In ${where}, by an agent, git or another app.`,
      content: <ChangeLines arrivals={shown} session={session} />,
      durationMs: Infinity,
      retained: true,
      ...(undoable
        ? {
            action: {
              label: 'Undo',
              onClick: () => {
                if (session.store.getSnapshot().history.past.at(-1)?.id === arrived.step) {
                  session.store.undo()
                }
                arrivals.current = []
                toast.dismiss(OUTSIDE_NOTICE)
              },
            },
          }
        : {}),
      onDismiss: () => {
        arrivals.current = []
      },
    })
  }, [arrived, place, latest, session])

  return null
}
