import type { MenuEntry, ToolbarCommand, ToolbarItem } from '@polymorph/react-ui'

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
 * The bar's commands, in one list the bar draws and the command search offers by name. Each
 * section is a group of the search, and has its own place in the bar: the project's own commands
 * are in the menu beside its name (`projectMenu`), the three areas are a switch, and the rest are
 * the Toolbar (`toolbarItems`), but for Play, which is a button of its own because it is what a
 * person shows their work with.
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
  const play = usePlayCommand()
  const agent = useAgentCommand()
  const handoff = useHandoffCommand()
  const views = useViewsCommand()
  const comments = useCommentsView()

  return [
    {
      group: 'Project',
      commands: [
        {
          id: 'new',
          label: 'New project…',
          onSelect: onNew,
          words: ['project', 'start', 'create'],
        },
        {
          id: 'open',
          label: 'Open a project…',
          onSelect: onOpen,
          words: ['project', 'folder', 'file'],
        },
        {
          id: 'save',
          // With no place of its own yet, saving asks for one.
          label: state.place.kind === 'none' ? 'Save to your computer…' : 'Save',
          disabled: !editable,
          onSelect: () => void session.save(),
          words: ['project', 'keep', 'folder', 'file'],
        },
        {
          id: 'download',
          label: 'Download a copy',
          disabled: project === null,
          onSelect: () => void session.download(),
          words: ['project', 'file', 'backup', 'polymorph'],
        },
        {
          id: 'export',
          label: 'Export the design system…',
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
          label: 'Components',
          pressed: view.area === 'sheet',
          disabled: project === null,
          onSelect: () => session.view.set({ area: 'sheet' }),
          words: ['show', 'system sheet', 'members', 'library', 'specimens', 'states'],
        },
      ],
    },
    {
      group: 'History',
      commands: [
        {
          id: 'undo',
          label: 'Undo',
          icon: 'undo',
          disabled: !editable || history.past.length === 0,
          onSelect: () => session.store.undo(),
          words: ['back', 'revert'],
        },
        {
          id: 'redo',
          label: 'Redo',
          icon: 'redo',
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

/** The command with an id, out of every section. */
export function commandOf(sections: readonly BarSection[], id: string): BarCommand | undefined {
  return sections.flatMap((section) => section.commands).find((command) => command.id === id)
}

/** The areas the bar's switch shows, each with the word on it, in its order. */
export const AREAS = ['canvas', 'screens', 'sheet'] as const

/**
 * The project's own commands as the menu beside its name draws them, under the words that say
 * where the project is saved: keeping it first, then starting or opening another.
 */
export function projectMenu(sections: readonly BarSection[], saved: string): MenuEntry[] {
  const entry = (id: string): MenuEntry[] => {
    const command = commandOf(sections, id)
    if (command === undefined) return []
    const { label, disabled, onSelect } = command
    return [{ label, onSelect, ...(disabled === true ? { disabled } : {}) }]
  }
  return [
    { kind: 'label', label: saved },
    ...entry('save'),
    ...entry('download'),
    ...entry('export'),
    { kind: 'separator' },
    ...entry('new'),
    ...entry('open'),
  ]
}

/** The Toolbar's runs, by command, with a separator between them. */
const RUNS = [
  ['undo', 'redo'],
  ['history', 'comments', 'handoff'],
  ['agent', 'views'],
] as const

/** The commands the bar's Toolbar draws. */
export function toolbarItems(sections: readonly BarSection[]): ToolbarItem[] {
  return RUNS.flatMap((run, index) => {
    const commands = run.flatMap((id) => {
      const command = commandOf(sections, id)
      if (command === undefined) return []
      const { words: _words, ...item } = command
      return [item]
    })
    return index === 0 ? commands : [{ kind: 'separator' as const }, ...commands]
  })
}
