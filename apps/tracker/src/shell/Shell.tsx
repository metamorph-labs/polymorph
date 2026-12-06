import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  AppShell,
  AvatarButton,
  Badge,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  Inline,
  Menu,
  SplitButton,
  Tooltip,
  type BreadcrumbItem,
  type IconRole,
} from '@polymorph/react-ui'

import { filterIssues, neighbours, sortIssues } from '../logic/issues'
import type { Template } from '../logic/templates'
import { navigate, paths, type Route } from '../router'
import type { IssueDraft } from '../state/reduce'
import { useApp } from '../state/store'
import { ThemeSwitch } from '../ThemeSwitch'
import { WORDS } from '../words'
import { focusedIssue, focusSearch, isTyping, moveRow, overlayOpen } from './keys'
import { LabelsDialog } from './LabelsDialog'
import { Palette } from './Palette'
import { QuickCreate, type QuickCreateRequest } from './QuickCreate'
import { Shortcuts } from './Shortcuts'
import { MOD_KEY, UiContext, type PaletteMode, type Ui } from './ui'

interface Destination {
  href: string
  label: string
  icon: IconRole
  /** The key that follows `G`. */
  key: string
  holds: readonly Route['name'][]
}

const DESTINATIONS: readonly Destination[] = [
  {
    href: paths.myWork,
    label: WORDS.nav.myWork,
    icon: 'home',
    key: 'm',
    holds: ['myWork', 'home'],
  },
  { href: paths.inbox, label: WORDS.nav.inbox, icon: 'inbox', key: 'n', holds: ['inbox'] },
  {
    href: paths.issues,
    label: WORDS.nav.issues,
    icon: 'list-bulleted',
    key: 'i',
    holds: ['issues', 'issue', 'newIssue'],
  },
  { href: paths.board(), label: WORDS.nav.board, icon: 'table', key: 'b', holds: ['board'] },
  { href: paths.cycles, label: WORDS.nav.cycles, icon: 'time', key: 'c', holds: ['cycles'] },
  {
    href: paths.projects,
    label: WORDS.nav.projects,
    icon: 'folder',
    key: 'p',
    holds: ['projects', 'project'],
  },
  { href: paths.team, label: WORDS.nav.team, icon: 'team', key: 't', holds: ['team'] },
  {
    href: paths.settings,
    label: WORDS.nav.settings,
    icon: 'settings',
    key: 's',
    holds: ['settings'],
  },
]

/** How long `G` waits for its second key. */
const SEQUENCE_MS = 1200

/** What the shell's transition is keyed on: the page, not what is open inside it. */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'issue':
      return `issue:${route.issueId}`
    case 'project':
      return `project:${route.projectId}`
    default:
      return route.name
  }
}

export interface ShellProps {
  route: Route
  children: React.ReactNode
}

/**
 * The signed-in app's frame: the rail, the top bar, and the overlays any screen opens (the
 * palette, the short new-issue form, the shortcut list, the confirmations). It also answers the
 * keyboard: every single-key shortcut is bound here.
 */
export function Shell({ route, children }: ShellProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const app = useApp()
  const { data, state, dispatch, me, project, issue, cycle, person } = app
  const words = WORDS.shell
  const [paletteMode, setPaletteMode] = useState<PaletteMode | null>(null)
  const [paletteIds, setPaletteIds] = useState<string[]>([])
  const [request, setRequest] = useState<QuickCreateRequest | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [deleting, setDeleting] = useState<{ ids: string[]; then?: () => void } | null>(null)
  const [labelling, setLabelling] = useState<string[] | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const unread = state.notifications.filter(
    (entry) => entry.personId === me.id && !entry.read,
  ).length

  /** The issues a change acts on: the ticked rows, else the open issue, else the focused one. */
  const targets = useCallback((): string[] => {
    if (route.name === 'issues' && state.selection.length > 0) return state.selection
    if (route.name === 'issue') return issue(route.issueId) === undefined ? [] : [route.issueId]
    const focused = focusedIssue()
    return focused !== null && issue(focused) !== undefined ? [focused] : []
  }, [route, state.selection, issue])

  const ui = useMemo<Ui>(
    () => ({
      // A moment later, so a command chosen in the palette opens its list after the palette has
      // closed on the choice.
      palette: (mode = 'root', ids) => {
        const acting = ids ?? targets()
        window.setTimeout(() => {
          setPaletteIds(acting)
          setPaletteMode(mode !== 'root' && acting.length === 0 ? 'root' : mode)
        }, 0)
      },
      create: (template: Template = 'blank', preset: Partial<IssueDraft> = {}) =>
        setRequest({ template, preset }),
      shortcuts: () => setShortcutsOpen(true),
      confirmDelete: (ids, then) => setDeleting(then === undefined ? { ids } : { ids, then }),
      addLabels: (ids) => setLabelling(ids),
      signOut: () => setSigningOut(true),
    }),
    [targets],
  )

  // The keyboard. One listener reads the newest state through a ref, so it is bound once.
  const live = useRef({ route, state, ui, targets, app })
  useEffect(() => {
    live.current = { route, state, ui, targets, app }
  })
  useEffect(() => {
    let sequence: number | null = null
    const endSequence = () => {
      if (sequence !== null) window.clearTimeout(sequence)
      sequence = null
    }
    const onKey = (event: KeyboardEvent) => {
      const now = live.current
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
      const mod = event.metaKey || event.ctrlKey
      if (mod && key === 'k' && !event.shiftKey && !event.altKey) {
        // In a rich-text field Mod+K is the link shortcut.
        if (event.target instanceof Element && event.target.closest('[contenteditable="true"]')) {
          return
        }
        event.preventDefault()
        now.ui.palette('root')
        return
      }
      if (isTyping(event.target) || overlayOpen() || event.altKey) return
      if (mod) {
        if (key === 'z' && !event.shiftKey && now.state.undo !== null) {
          event.preventDefault()
          now.app.undo()
        } else if (key === 'Backspace' || key === 'Delete') {
          const ids = now.targets()
          if (ids.length === 0) return
          event.preventDefault()
          now.ui.confirmDelete(ids)
        }
        return
      }
      if (!now.state.prefs.shortcuts) return
      if (sequence !== null) {
        endSequence()
        const destination = DESTINATIONS.find((entry) => entry.key === key)
        if (destination !== undefined) {
          event.preventDefault()
          navigate(destination.href)
        }
        return
      }
      const act = (run: () => void) => {
        event.preventDefault()
        run()
      }
      switch (key) {
        case 'g':
          act(() => {
            sequence = window.setTimeout(endSequence, SEQUENCE_MS)
          })
          break
        case '?':
          act(now.ui.shortcuts)
          break
        case 'c':
          act(() => now.ui.create('blank'))
          break
        case '/':
          act(() => {
            if (!focusSearch()) {
              navigate(paths.issues)
              window.setTimeout(focusSearch, 50)
            }
          })
          break
        case 'j':
        case 'k': {
          const step = key === 'j' ? 1 : -1
          if (now.route.name === 'issue') {
            const { state: held } = now
            const listed = sortIssues(
              filterIssues(held.issues, held.filters, {
                meId: held.accountId ?? '',
                today: data.today,
              }),
              held.sort,
              held.people,
            )
            const around = neighbours(held.issues, listed, now.route.issueId)
            const to = step === 1 ? around.next : around.previous
            if (to !== null) act(() => navigate(paths.issue(to.id)))
          } else act(() => moveRow(step))
          break
        }
        case 'x': {
          if (now.route.name !== 'issues') break
          const focused = focusedIssue()
          if (focused === null) break
          const { selection } = now.state
          act(() =>
            dispatch({
              type: 'select',
              ids: selection.includes(focused)
                ? selection.filter((id) => id !== focused)
                : [...selection, focused],
            }),
          )
          break
        }
        case 'Escape':
          if (now.route.name === 'issues' && now.state.selection.length > 0) {
            act(() => dispatch({ type: 'select', ids: [] }))
          }
          break
        case 's':
        case 'a':
        case 'p': {
          const ids = now.targets()
          if (ids.length === 0) break
          const mode = key === 's' ? 'status' : key === 'a' ? 'assignee' : 'priority'
          act(() => now.ui.palette(mode, ids))
          break
        }
        case 'l': {
          const ids = now.targets()
          if (ids.length > 0) act(() => now.ui.addLabels(ids))
          break
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      endSequence()
      window.removeEventListener('keydown', onKey)
    }
  }, [data.today, dispatch])

  const crumbs = ((): BreadcrumbItem[] => {
    switch (route.name) {
      case 'issue': {
        const found = issue(route.issueId)
        const home = project(found?.projectId ?? null)
        return [
          { label: WORDS.nav.issues, href: paths.issues },
          ...(home === undefined ? [] : [{ label: home.name, href: paths.project(home.id) }]),
          { label: found?.id ?? route.issueId },
        ]
      }
      case 'newIssue':
        return [{ label: WORDS.nav.issues, href: paths.issues }, { label: WORDS.create.title }]
      case 'project':
        return [
          { label: WORDS.nav.projects, href: paths.projects },
          { label: project(route.projectId)?.name ?? route.projectId },
        ]
      case 'cycles':
        return route.cycleId === null
          ? []
          : [
              { label: WORDS.nav.cycles, href: paths.cycles },
              { label: cycle(route.cycleId)?.name ?? route.cycleId },
            ]
      case 'board':
        return route.projectId === null
          ? []
          : [
              { label: WORDS.nav.board, href: paths.board() },
              { label: project(route.projectId)?.name ?? route.projectId },
            ]
      case 'team':
        return route.personId === null
          ? []
          : [
              { label: WORDS.nav.team, href: paths.team },
              { label: person(route.personId)?.name ?? route.personId },
            ]
      default:
        return []
    }
  })()

  const onIssuesList = route.name === 'issues'
  const deletingIds = deleting?.ids ?? []

  return (
    <UiContext.Provider value={ui}>
      <AppShell
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        resizable
        brand={
          <Badge variant="solid" tone="accent">
            {collapsed ? WORDS.product.name.charAt(0) : WORDS.product.name}
          </Badge>
        }
        messages={{
          primaryNavigation: words.primaryNavigation,
          expandSidebar: words.expandSidebar,
          collapseSidebar: words.collapseSidebar,
          openNavigation: words.openNavigation,
          closeNavigation: words.closeNavigation,
          skipToContent: words.skipToContent,
          resizeSidebar: words.resizeSidebar,
        }}
        transitionKey={screenKey(route)}
        topbar={{
          leading:
            crumbs.length === 0 ? undefined : <Breadcrumbs label={words.location} items={crumbs} />,
          trailing: (
            <Inline gap={2} align="center">
              <Tooltip content={words.searchHint(MOD_KEY)}>
                <Button
                  variant="ghost"
                  tone="neutral"
                  size="sm"
                  iconOnly
                  icon="search"
                  label={words.search}
                  onClick={() => ui.palette('root')}
                />
              </Tooltip>
              <Button
                variant="ghost"
                tone="neutral"
                size="sm"
                iconOnly
                icon="help"
                label={words.help}
                onClick={ui.shortcuts}
              />
              <ThemeSwitch size="sm" words={words.look} modeOrder={['system', 'light', 'dark']} />
              <SplitButton
                size="sm"
                icon="add"
                label={WORDS.create.button}
                menuLabel={WORDS.create.menuLabel}
                onClick={() => ui.create('blank')}
                entries={[
                  { label: WORDS.create.bug, onSelect: () => ui.create('bug') },
                  { label: WORDS.create.feature, onSelect: () => ui.create('feature') },
                  { kind: 'separator' },
                  {
                    label: WORDS.create.fullForm,
                    icon: 'forward',
                    onSelect: () => navigate(paths.newIssue),
                  },
                ]}
              />
              <Menu
                align="end"
                trigger={<AvatarButton size="sm" name={me.name} label={words.account(me.name)} />}
                items={[
                  { kind: 'label', label: `${me.name} · ${me.role}` },
                  {
                    label: words.accountMenu.profile,
                    icon: 'user',
                    onSelect: () => navigate(paths.person(me.id)),
                  },
                  {
                    label: words.accountMenu.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings),
                  },
                  {
                    label: words.accountMenu.shortcuts,
                    icon: 'help',
                    kbd: '?',
                    onSelect: ui.shortcuts,
                  },
                  { kind: 'separator' },
                  { label: words.accountMenu.signOut, icon: 'signout', onSelect: ui.signOut },
                ]}
              />
            </Inline>
          ),
        }}
        sidebar={
          <>
            {DESTINATIONS.map((destination) => (
              <AppShell.NavItem
                key={destination.href}
                icon={destination.icon}
                label={destination.label}
                href={destination.href}
                // One item is current: a saved view or a project has its own item below, so
                // Issues and Projects give way to it.
                current={
                  destination.holds.includes(route.name) &&
                  !(destination.href === paths.issues && onIssuesList && state.viewId !== null) &&
                  !(destination.href === paths.projects && route.name === 'project')
                }
                end={
                  destination.href === paths.inbox && unread > 0 ? (
                    <Badge tone="accent" variant="solid">
                      {String(unread)}
                    </Badge>
                  ) : undefined
                }
              />
            ))}
            <AppShell.NavGroup label={words.views}>
              {state.views.map((view) => (
                <AppShell.NavItem
                  key={view.id}
                  icon="filter"
                  label={view.name}
                  current={onIssuesList && state.viewId === view.id}
                  onSelect={() => {
                    dispatch({ type: 'applyView', viewId: view.id })
                    navigate(paths.issues)
                  }}
                />
              ))}
            </AppShell.NavGroup>
            <AppShell.NavGroup label={words.projects}>
              {data.projects.map((entry) => (
                <AppShell.NavItem
                  key={entry.id}
                  label={entry.name}
                  href={paths.project(entry.id)}
                  current={route.name === 'project' && route.projectId === entry.id}
                />
              ))}
            </AppShell.NavGroup>
          </>
        }
      >
        {children}
      </AppShell>
      <Palette
        mode={paletteMode}
        targetIds={paletteIds}
        onClose={() => setPaletteMode(null)}
        onSignOut={ui.signOut}
      />
      <QuickCreate request={request} onClose={() => setRequest(null)} />
      <Shortcuts open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <LabelsDialog ids={labelling} onClose={() => setLabelling(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title={WORDS.deleteDialog.title(deletingIds)}
        description={WORDS.deleteDialog.body(deletingIds.length)}
        confirmLabel={WORDS.deleteDialog.confirm(deletingIds.length)}
        cancelLabel={WORDS.deleteDialog.cancel}
        tone="danger"
        onConfirm={() => {
          if (deleting === null) return
          // Leaving first: the page of a deleted issue has nothing to draw.
          if (route.name === 'issue' && deleting.ids.includes(route.issueId)) {
            navigate(paths.issues, { replace: true })
          }
          app.remove(deleting.ids)
          deleting.then?.()
        }}
      />
      <ConfirmDialog
        open={signingOut}
        onOpenChange={setSigningOut}
        title={WORDS.settings.signOutTitle}
        description={WORDS.settings.signOutBody}
        confirmLabel={WORDS.settings.signOutConfirm}
        cancelLabel={WORDS.settings.signOutCancel}
        tone="accent"
        onConfirm={() => {
          dispatch({ type: 'signOut' })
          navigate(paths.signIn)
        }}
      />
    </UiContext.Provider>
  )
}
