import {
  Badge,
  Banner,
  Button,
  InlineEdit,
  Menu,
  Stack,
  Text,
  Toolbar,
  Tour,
} from '@polymorph/react-ui'

import { toolbarItems, useBarSections } from '../commands/bar'
import { SEARCH_USES } from '../commands/catalogue'
import { openSearch } from '../commands/search-store'
import { showTour, TOUR_TARGETS } from '../commands/tour'
import { BarRow } from '../../harness/studio/BarRow'
import { useDispatch, useProjectState, useSession } from '../state/context'
import { saveMark, type ProjectState } from '../state/project-store'
import { chordText } from './keys'

/**
 * Studio's bar, one row: its name and the Beta badge, the open project's name, which a person
 * edits in place, the mark that says where the project is saved, the project commands and the
 * help menu. The project commands are a list of their own, which the command search offers too
 * (`commands/bar.ts`). The commands that do not fit fold into the Toolbar's more control, so the
 * row never wraps (`BarRow`). Under the row, while another tab writes the project, the banner that says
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
  const dispatch = useDispatch()
  const { project, writable } = state
  const editable = project !== null && writable
  // The commands are one list with the command search's (`commands/bar.ts`).
  const commands = toolbarItems(useBarSections({ onNew, onOpen, onExport }))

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
          <Tour.Target name={TOUR_TARGETS.commands}>
            <Toolbar
              label="Project"
              size="sm"
              items={commands}
              overflowLabel="More project commands"
            />
          </Tour.Target>
        }
        end={
          <Tour.Target name={TOUR_TARGETS.help}>
            <Menu
              align="end"
              trigger={
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="help"
                  label="Help"
                />
              }
              items={[
                {
                  label: 'Find a command…',
                  kbd: chordText(SEARCH_USES.find.keys[0]),
                  onSelect: openSearch,
                },
                {
                  label: 'Keyboard keys',
                  kbd: chordText(SEARCH_USES.keys.keys[0]),
                  onSelect: onKeys,
                },
                { label: 'Show the tour', onSelect: showTour },
                { label: 'Browser support', onSelect: onBrowserSupport },
              ]}
            />
          </Tour.Target>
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
