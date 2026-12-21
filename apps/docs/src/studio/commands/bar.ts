import type { ToolbarCommand, ToolbarItem } from '@polymorph/react-ui'

import { closeComments, openComments, useCommentsView } from '../comments/view'
import { usePlayCommand } from '../flows/PlayHost'
import { useHandoffCommand } from '../handoff/command'
import { closeHandoff } from '../handoff/view'
import { useAgentCommand } from '../live/command'
import { withPanel } from '../shell/panels'
import { useProjectState, useSession, useView } from '../state/context'
import { useViewsCommand } from '../views/bar'
import { useOnePanelAtATime } from '../../harness/studio/StudioLayout'

/**
 * The bar's project commands, in one list the bar draws as its Toolbar and the command search
 * offers by name: New, Open, Save, Download and Export; the three areas; Undo, Redo and History;
 * then Comments, Play, Handoff, the live agent and, while a view is on, the views. Each section is
 * a run of the Toolbar between separators, and a group of the search.
 */

/** A bar command, with the words a designer may look for it by. */
export interface BarCommand extends ToolbarCommand {
  words?: readonly string[]
}

/** A run of the bar's commands between separators, named as the search groups it. */
export interface BarSection {
  group: string
  commands: readonly BarCommand[]
}

/** What the page opens for the bar's commands that open a dialog. */
export interface BarHandlers {
  onNew: () => void
  onOpen: () => void
  /** Opens the export of the system's files, stylesheet and design tokens. */
  onExport: () => void
}

/** The bar's commands, by section. Inside `StudioProvider` and `PlayHost`. */
export function useBarSections({ onNew, onOpen, onExport }: BarHandlers): readonly BarSection[] {
  const session = useSession()
  const state = useProjectState()
  const view = useView()
  const onePanel = useOnePanelAtATime()
  const { project, history, writable } = state
  const editable = project !== null && writable
  // The bar's commands are words, so Play and the agent read as words too.
  const { icon: _icon, ...play } = usePlayCommand()
  const { icon: _agentIcon, ...agent } = useAgentCommand()
  const handoff = useHandoffCommand()
  const views = useViewsCommand()
  const comments = useCommentsView()

  return [
    {
      group: 'Project',
      commands: [
        { id: 'new', label: 'New', onSelect: onNew, words: ['project', 'start', 'create'] },
        { id: 'open', label: 'Open', onSelect: onOpen, words: ['project', 'folder', 'file'] },
        {
          id: 'save',
          label: 'Save',
          disabled: !editable,
          onSelect: () => void session.save(),
          words: ['project', 'keep', 'folder', 'file'],
        },
        {
          id: 'download',
          label: 'Download',
          disabled: project === null,
          onSelect: () => void session.download(),
          words: ['project', 'file', 'backup', 'polymorph'],
        },
        {
          id: 'export',
          label: 'Export',
          disabled: project === null,
          onSelect: onExport,
          words: ['tokens', 'css', 'json', 'theme', 'files', 'stylesheet', 'zip'],
        },
      ],
    },
    {
      group: 'Show',
      commands: [
        {
          id: 'canvas',
          label: 'Canvas',
          pressed: view.area === 'canvas',
          disabled: project === null,
          onSelect: () => session.view.set({ area: 'canvas' }),
          words: ['show', 'screens', 'frames', 'board', 'overview', 'back'],
        },
        {
          id: 'screens',
          label: 'Screen',
          pressed: view.area === 'screens',
          disabled: project === null,
          onSelect: () => session.view.set({ area: 'screens' }),
          words: ['show', 'preview', 'stage', 'edit'],
        },
        {
          id: 'sheet',
          label: 'System sheet',
          pressed: view.area === 'sheet',
          disabled: project === null,
          onSelect: () => session.view.set({ area: 'sheet' }),
          words: ['show', 'components', 'members', 'library', 'specimens', 'states'],
        },
      ],
    },
    {
      group: 'History',
      commands: [
        {
          id: 'undo',
          label: 'Undo',
          disabled: !editable || history.past.length === 0,
          onSelect: () => session.store.undo(),
          words: ['back', 'revert'],
        },
        {
          id: 'redo',
          label: 'Redo',
          disabled: !editable || history.future.length === 0,
          onSelect: () => session.store.redo(),
          words: ['again', 'forward'],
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
          words: ['versions', 'steps', 'changes', 'restore', 'compare'],
        },
      ],
    },
    {
      group: 'Review and hand off',
      // Comments, Handoff and History share the end edge: opening one closes the others.
      commands: [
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
            if (view.panels.history)
              session.view.set({ panels: { ...view.panels, history: false } })
          },
          words: ['feedback', 'review', 'threads', 'notes'],
        },
        { ...play, words: ['prototype', 'present', 'flow', 'try', 'run'] },
        { ...handoff, words: ['code', 'developer', 'dev mode', 'health', 'guide'] },
        { ...agent, words: ['ai', 'assistant', 'mcp', 'claude', 'codex', 'live', 'connect'] },
        // Shown only while a view of the screen is on; a press turns every view off.
        ...(views === null
          ? []
          : [{ ...views, words: ['views', 'turn off', 'vision', 'language'] }]),
      ],
    },
  ]
}

/** The sections as the bar's Toolbar draws them: the commands, with a separator between runs. */
export function toolbarItems(sections: readonly BarSection[]): ToolbarItem[] {
  return sections.flatMap((section, index) => {
    const commands = section.commands.map(({ words: _words, ...command }) => command)
    return index === 0 ? commands : [{ kind: 'separator' as const }, ...commands]
  })
}
