import {
  Badge,
  Banner,
  Button,
  InlineEdit,
  Menu,
  Stack,
  Text,
  Toolbar,
  type ToolbarItem,
} from '@polymorph/react-ui'

import { closeComments, openComments, useCommentsView } from '../comments/view'
import { usePlayCommand } from '../flows/PlayHost'
import { useHandoffCommand } from '../handoff/command'
import { closeHandoff } from '../handoff/view'
import { BarRow } from '../../harness/studio/BarRow'
import { useOnePanelAtATime } from '../../harness/studio/StudioLayout'
import { useDispatch, useProjectState, useSession, useView } from '../state/context'
import { saveMark, type ProjectState } from '../state/project-store'
import { withPanel } from './panels'
import { useAgentCommand } from '../live/command'
import { useViewsCommand } from '../views/bar'

/**
 * Studio's bar, one row: its name and the Beta badge, the open project's name, which a person
 * edits in place, the mark that says where the project is saved, the project commands and the
 * help menu. The commands that do not fit fold into the Toolbar's more control, so the row never
 * wraps (`BarRow`). Under the row, while another tab writes the project, the banner that says
 * this tab only reads it.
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
  /** Opens the export of the system's files, stylesheet and design tokens. */
  onExport: () => void
}

export function StudioBar({ onNew, onOpen, onExport, onBrowserSupport, onKeys }: StudioBarProps) {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const onePanel = useOnePanelAtATime()
  const dispatch = useDispatch()
  const { project, history, writable } = state
  const editable = project !== null && writable
  // The bar's commands are words, so Play reads as a word too.
  const { icon: _icon, ...play } = usePlayCommand()
  const { icon: _agentIcon, ...agent } = useAgentCommand()
  const views = useViewsCommand()
  const handoff = useHandoffCommand()
  const comments = useCommentsView()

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
    { id: 'export', label: 'Export', disabled: project === null, onSelect: onExport },
    { kind: 'separator' },
    {
      id: 'canvas',
      label: 'Canvas',
      pressed: view.area === 'canvas',
      disabled: project === null,
      onSelect: () => session.view.set({ area: 'canvas' }),
    },
    {
      id: 'screens',
      label: 'Screen',
      pressed: view.area === 'screens',
      disabled: project === null,
      onSelect: () => session.view.set({ area: 'screens' }),
    },
    {
      id: 'sheet',
      label: 'System sheet',
      pressed: view.area === 'sheet',
      disabled: project === null,
      onSelect: () => session.view.set({ area: 'sheet' }),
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
      onSelect: () => {
        if (!view.panels.history) {
          closeComments()
          closeHandoff()
        }
        session.view.set({
          panels: withPanel(view.panels, 'history', !view.panels.history, onePanel),
        })
      },
    },
    { kind: 'separator' },
    // Comments, Handoff and History share the end edge: opening one closes the others.
    {
      id: 'comments',
      label: 'Comments',
      pressed: comments.open,
      disabled: project === null,
      onSelect: () => {
        if (comments.open) {
          closeComments()
          return
        }
        closeHandoff()
        openComments()
        if (view.panels.history) session.view.set({ panels: { ...view.panels, history: false } })
      },
    },
    play,
    handoff,
    agent,
    // Shown only while a view of the screen is on; a press turns every view off.
    ...(views === null ? [] : [views]),
  ]

  return (
    <Stack gap={3}>
      <BarRow
        title="Studio"
        beside={<Badge tone="accent">Beta</Badge>}
        {...(project === null
          ? {}
          : {
              name: (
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
              ),
              status: (
                <Text size="sm" tone="secondary" lines={1}>
                  {markText(state)}
                </Text>
              ),
            })}
        commands={
          <Toolbar
            label="Project"
            size="sm"
            items={commands}
            overflowLabel="More project commands"
          />
        }
        end={
          <Menu
            align="end"
            trigger={
              <Button variant="ghost" tone="neutral" size="sm" iconOnly icon="help" label="Help" />
            }
            items={[
              { label: 'Browser support', onSelect: onBrowserSupport },
              { label: 'Keyboard keys', onSelect: onKeys },
            ]}
          />
        }
      />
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
