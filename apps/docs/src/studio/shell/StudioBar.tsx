import {
  Badge,
  Banner,
  Button,
  Inline,
  InlineEdit,
  Menu,
  PageHeader,
  Stack,
  Text,
  Toolbar,
  type ToolbarItem,
} from '@polymorph/react-ui'

import { useDispatch, useProjectState, useSession, useView } from '../state/context'
import { saveMark, type ProjectState } from '../state/project-store'

/**
 * Studio's bar: its name, the open project's name, which a person edits in place, the project
 * commands, the mark that says where the project is saved, and the help menu. Under them, while
 * another tab writes the project, the banner that says this tab only reads it.
 */

/** What the save mark says. */
export function markText(state: ProjectState): string {
  if (!state.writable) return 'Read-only in this tab'
  const mark = saveMark(state)
  if (mark.kind === 'place') return `Saved to ${mark.place.name}`
  if (mark.kind === 'browser') return 'Saved in this browser only'
  return 'Unsaved changes'
}

export interface StudioBarProps {
  onNew: () => void
  onOpen: () => void
  onBrowserSupport: () => void
  onKeys: () => void
}

export function StudioBar({ onNew, onOpen, onBrowserSupport, onKeys }: StudioBarProps) {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const dispatch = useDispatch()
  const { project, history, writable } = state
  const editable = project !== null && writable

  const commands: ToolbarItem[] = [
    { id: 'new', label: 'New', onSelect: onNew },
    { id: 'open', label: 'Open', onSelect: onOpen },
    { id: 'save', label: 'Save', disabled: !editable, onSelect: () => void session.save() },
    {
      id: 'download',
      label: 'Download',
      disabled: project === null,
      onSelect: () => void session.download(),
    },
    { kind: 'separator' },
    {
      id: 'undo',
      label: 'Undo',
      disabled: !editable || history.past.length === 0,
      onSelect: () => session.store.undo(),
    },
    {
      id: 'redo',
      label: 'Redo',
      disabled: !editable || history.future.length === 0,
      onSelect: () => session.store.redo(),
    },
    {
      id: 'history',
      label: 'History',
      pressed: view.panels.history,
      disabled: project === null,
      onSelect: () =>
        session.view.set({ panels: { ...view.panels, history: !view.panels.history } }),
    },
  ]

  return (
    <Stack gap={3}>
      <Inline justify="between" align="center" gap={4} wrap>
        <Inline gap={3} align="baseline" wrap>
          <PageHeader title="Studio" />
          <Badge tone="accent">Beta</Badge>
        </Inline>
        <Inline gap={2} align="center" wrap>
          <Toolbar label="Project" items={commands} overflowLabel="More project commands" />
          <Menu
            align="end"
            trigger={<Button variant="ghost" tone="neutral" label="Help" />}
            items={[
              { label: 'Browser support', onSelect: onBrowserSupport },
              { label: 'Keyboard keys', onSelect: onKeys },
            ]}
          />
        </Inline>
      </Inline>
      {project === null ? null : (
        <Inline gap={4} align="center" wrap>
          <InlineEdit
            label="Project name"
            messages={{
              edit: () => 'Rename the project',
              save: 'Save the name',
              cancel: 'Keep the name',
            }}
            size="sm"
            value={project.manifest.name}
            required
            disabled={!editable}
            onCommit={(name) =>
              dispatch([{ type: 'project.rename', name: name.trim() }], {
                label: 'Rename the project',
              })
            }
          />
          <Text size="sm" tone="secondary">
            {markText(state)}
          </Text>
        </Inline>
      )}
      {project !== null && !writable ? (
        <Banner
          tone="info"
          action={
            state.canTakeOver ? (
              <Button
                variant="soft"
                size="sm"
                label="Take over"
                onClick={() => void session.takeOver()}
              />
            ) : undefined
          }
        >
          {state.canTakeOver
            ? 'The other tab has let this project go. Take over to work on it here.'
            : 'This project is open in another tab, so this tab only reads it. You’ll see that tab’s changes here as it saves them.'}
        </Banner>
      ) : null}
    </Stack>
  )
}
