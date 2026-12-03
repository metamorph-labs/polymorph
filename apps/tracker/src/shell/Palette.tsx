import { useState } from 'react'

import { setMode } from '@polymorph/engine/runtime'
import { Command, type CommandItem } from '@polymorph/react-ui'

import { PRIORITY_LABEL, STATUS_LABEL } from '../data/labels'
import { PRIORITIES, STATUSES } from '../data/types'
import { phaseOf } from '../logic/cycles'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { WORDS } from '../words'
import { MOD_KEY, useUi, type PaletteMode } from './ui'

export interface PaletteProps {
  /** The mode on show, or `null` while the palette is closed. */
  mode: PaletteMode | null
  /** The issues a change acts on: the selection, the open issue or the focused row. */
  targetIds: string[]
  onClose: () => void
  onSignOut: () => void
}

/**
 * The command palette. Its first list holds every command, destination, view, project, person
 * and issue. A command that needs a choice (a status, a person) swaps the list for that choice.
 */
export function Palette({ mode, targetIds, onClose, onSignOut }: PaletteProps) {
  const app = useApp()
  const ui = useUi()
  const { data, state, me, edit, undo, dispatch } = app
  const words = WORDS.palette
  const target = WORDS.count.which(targetIds)
  const hasTarget = targetIds.length > 0
  const go = (href: string) => () => navigate(href)

  const root = (): CommandItem[] => [
    {
      id: 'new',
      label: words.newIssue,
      icon: 'add',
      hint: 'C',
      group: words.groups.create,
      onSelect: () => ui.create('blank'),
    },
    {
      id: 'new-bug',
      label: words.newBug,
      icon: 'add',
      group: words.groups.create,
      onSelect: () => ui.create('bug'),
    },
    {
      id: 'new-feature',
      label: words.newFeature,
      icon: 'add',
      group: words.groups.create,
      onSelect: () => ui.create('feature'),
    },
    ...(hasTarget
      ? (
          [
            { id: 'do-status', label: words.changeStatus, hint: 'S', mode: 'status' },
            { id: 'do-assign', label: words.assign, hint: 'A', mode: 'assignee' },
            { id: 'do-priority', label: words.setPriority, hint: 'P', mode: 'priority' },
            { id: 'do-cycle', label: words.moveCycle, mode: 'cycle' },
          ] as const
        ).map((entry): CommandItem => ({
          id: entry.id,
          label: entry.label,
          icon: 'edit',
          ...('hint' in entry ? { hint: entry.hint } : {}),
          group: words.groups.selection(target),
          onSelect: () => ui.palette(entry.mode, targetIds),
        }))
      : []),
    ...(hasTarget
      ? [
          {
            id: 'do-labels',
            label: words.addLabels,
            icon: 'tag',
            hint: 'L',
            group: words.groups.selection(target),
            onSelect: () => ui.addLabels(targetIds),
          } satisfies CommandItem,
          {
            id: 'do-delete',
            label: words.delete,
            icon: 'delete',
            group: words.groups.selection(target),
            onSelect: () => ui.confirmDelete(targetIds),
          } satisfies CommandItem,
        ]
      : []),
    ...(
      [
        ['my-work', WORDS.nav.myWork, 'home', paths.myWork, 'G M'],
        ['inbox', WORDS.nav.inbox, 'inbox', paths.inbox, 'G N'],
        ['issues', WORDS.nav.issues, 'list-bulleted', paths.issues, 'G I'],
        ['board', WORDS.nav.board, 'table', paths.board(), 'G B'],
        ['cycles', WORDS.nav.cycles, 'time', paths.cycles, 'G C'],
        ['projects', WORDS.nav.projects, 'folder', paths.projects, 'G P'],
        ['team', WORDS.nav.team, 'team', paths.team, 'G T'],
        ['settings', WORDS.nav.settings, 'settings', paths.settings, 'G S'],
      ] as const
    ).map(([id, label, icon, href, hint]): CommandItem => ({
      id: `go-${id}`,
      label,
      icon,
      hint,
      group: words.groups.goTo,
      onSelect: go(href),
    })),
    ...state.views.map((view): CommandItem => ({
      id: `view-${view.id}`,
      label: view.name,
      icon: 'filter',
      group: words.groups.views,
      keywords: ['view', 'filter'],
      onSelect: () => {
        dispatch({ type: 'applyView', viewId: view.id })
        navigate(paths.issues)
      },
    })),
    ...data.projects.map((project): CommandItem => ({
      id: `project-${project.id}`,
      label: project.name,
      icon: 'folder',
      group: words.groups.projects,
      keywords: [project.key, 'project'],
      onSelect: go(paths.project(project.id)),
    })),
    ...state.people.map((person): CommandItem => ({
      id: `person-${person.id}`,
      label: person.name,
      icon: 'user',
      group: words.groups.people,
      keywords: [person.role, person.team],
      onSelect: go(paths.person(person.id)),
    })),
    ...(state.undo === null
      ? []
      : [
          {
            id: 'undo',
            label: words.undo(state.undo.label),
            icon: 'undo',
            hint: `${MOD_KEY} Z`,
            group: words.groups.app,
            onSelect: undo,
          } satisfies CommandItem,
        ]),
    {
      id: 'shortcuts',
      label: words.shortcuts,
      icon: 'help',
      hint: '?',
      group: words.groups.app,
      onSelect: ui.shortcuts,
    },
    {
      id: 'mode-light',
      label: words.modeLight,
      icon: 'mode-light',
      group: words.groups.app,
      keywords: ['theme', 'appearance'],
      onSelect: () => setMode('light'),
    },
    {
      id: 'mode-dark',
      label: words.modeDark,
      icon: 'mode-dark',
      group: words.groups.app,
      keywords: ['theme', 'appearance'],
      onSelect: () => setMode('dark'),
    },
    {
      id: 'mode-system',
      label: words.modeSystem,
      icon: 'mode-system',
      group: words.groups.app,
      keywords: ['theme', 'appearance'],
      onSelect: () => setMode('system'),
    },
    {
      id: 'sign-out',
      label: words.signOut,
      icon: 'signout',
      group: words.groups.app,
      onSelect: onSignOut,
    },
    ...state.issues
      .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((issue): CommandItem => ({
        id: `issue-${issue.id}`,
        label: `${issue.id} ${issue.title}`,
        hint: STATUS_LABEL[issue.status],
        group: words.groups.issues,
        keywords: issue.labels,
        onSelect: go(paths.issue(issue.id)),
      })),
  ]

  const choices = (): { items: CommandItem[]; placeholder: string; label: string } => {
    switch (mode) {
      case 'status':
        return {
          label: words.statusFor(target),
          placeholder: words.pickStatus,
          items: STATUSES.map((status) => ({
            id: status,
            label: STATUS_LABEL[status],
            group: words.statusFor(target),
            onSelect: () =>
              edit(targetIds, { status }, WORDS.said.status(targetIds, STATUS_LABEL[status])),
          })),
        }
      case 'priority':
        return {
          label: words.priorityFor(target),
          placeholder: words.pickPriority,
          items: PRIORITIES.map((priority) => ({
            id: priority,
            label: PRIORITY_LABEL[priority],
            group: words.priorityFor(target),
            onSelect: () =>
              edit(
                targetIds,
                { priority },
                WORDS.said.priority(targetIds, PRIORITY_LABEL[priority]),
              ),
          })),
        }
      case 'assignee':
        return {
          label: words.assignFor(target),
          placeholder: words.pickPerson,
          items: [
            {
              id: 'none',
              label: WORDS.issueMenu.noOne,
              group: words.assignFor(target),
              onSelect: () =>
                edit(targetIds, { assigneeId: null }, WORDS.said.unassigned(targetIds)),
            },
            ...[me, ...state.people.filter((person) => person.id !== me.id)].map(
              (person): CommandItem => ({
                id: person.id,
                label: person.id === me.id ? `${person.name} (${WORDS.person.you})` : person.name,
                icon: 'user',
                hint: person.team,
                group: words.assignFor(target),
                keywords: [person.role],
                onSelect: () =>
                  edit(
                    targetIds,
                    { assigneeId: person.id },
                    WORDS.said.assigned(targetIds, person.name),
                  ),
              }),
            ),
          ],
        }
      case 'cycle':
        return {
          label: words.cycleFor(target),
          placeholder: words.pickCycle,
          items: [
            {
              id: 'none',
              label: WORDS.issueMenu.noCycle,
              group: words.cycleFor(target),
              onSelect: () => edit(targetIds, { cycleId: null }, WORDS.said.noCycle(targetIds)),
            },
            ...data.cycles
              .filter((cycle) => phaseOf(cycle, data.today) !== 'past')
              .map((cycle): CommandItem => ({
                id: cycle.id,
                label: cycle.name,
                hint: WORDS.cycles.phase[phaseOf(cycle, data.today)],
                group: words.cycleFor(target),
                onSelect: () =>
                  edit(targetIds, { cycleId: cycle.id }, WORDS.said.cycle(targetIds, cycle.name)),
              })),
          ],
        }
      default:
        return { label: words.label, placeholder: words.placeholder, items: root() }
    }
  }

  const shown =
    mode === null ? { label: words.label, placeholder: words.placeholder, items: [] } : choices()

  // A choice list that replaces the open list starts with an empty query and its first row
  // marked, so the palette is keyed on the number of those swaps. Opening and closing keep the
  // key, so the palette stays mounted and plays its own entrance and exit.
  const [swaps, setSwaps] = useState({ mode, count: 0 })
  if (swaps.mode !== mode) {
    const swapped = swaps.mode !== null && mode !== null
    setSwaps({ mode, count: swapped ? swaps.count + 1 : swaps.count })
  }

  return (
    <Command
      key={swaps.count}
      open={mode !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      items={shown.items}
      label={shown.label}
      placeholder={shown.placeholder}
      emptyMessage={words.empty}
      escapeHint={words.escape}
      spoken={words.spoken}
    />
  )
}
