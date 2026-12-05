import { useMemo, useRef, useState, type ReactNode } from 'react'

import {
  AppShell,
  AvatarButton,
  Badge,
  Banner,
  Breadcrumbs,
  Button,
  ConfirmDialog,
  Inline,
  Link,
  Menu,
  Tour,
  type BreadcrumbItem,
  type IconRole,
} from '@polymorph/react-ui'

import type { Appointment } from '../data/types'
import { fullName } from '../format'
import { monthsWithChanges, monthStatus } from '../logic/rota'
import { waitersFor } from '../logic/schedule'
import { navigate, paths, type Route } from '../router'
import { EMPTY_BOOKING_DRAFT } from '../state/reduce'
import { useApp, type Rights } from '../state/store'
import { ThemeSwitch } from '../ThemeSwitch'
import { WORDS } from '../words'
import { CancelDialog, OfferDialog } from './CancelDialog'
import { focusSearch, useKeys } from './keys'
import { MoveDialog } from './MoveDialog'
import { Shortcuts } from './Shortcuts'
import { UiContext, type Ui } from './ui'
import { VisitDrawer } from './VisitDrawer'

interface Destination {
  href: string
  label: string
  icon: IconRole
  /** The key that follows `G`. */
  key: string
  holds: readonly Route['name'][]
  needs?: keyof Rights
}

const DESTINATIONS: readonly Destination[] = [
  { href: paths.today, label: WORDS.nav.today, icon: 'home', key: 't', holds: ['today', 'home'] },
  {
    href: paths.calendar(),
    label: WORDS.nav.calendar,
    icon: 'calendar',
    key: 'c',
    holds: ['calendar', 'book'],
  },
  {
    href: paths.patients,
    label: WORDS.nav.patients,
    icon: 'team',
    key: 'p',
    holds: ['patients', 'patient', 'newPatient', 'editPatient'],
  },
  {
    href: paths.waitlist,
    label: WORDS.nav.waitlist,
    icon: 'time',
    key: 'w',
    holds: ['waitlist'],
    needs: 'desk',
  },
  { href: paths.rota(), label: WORDS.nav.rota, icon: 'table', key: 'r', holds: ['rota'] },
  {
    href: paths.clinics,
    label: WORDS.nav.clinics,
    icon: 'location',
    key: 'l',
    holds: ['clinics'],
    needs: 'desk',
  },
  {
    href: paths.insights,
    label: WORDS.nav.insights,
    icon: 'ledger',
    key: 'i',
    holds: ['insights'],
    needs: 'manage',
  },
  {
    href: paths.settings,
    label: WORDS.nav.settings,
    icon: 'settings',
    key: 's',
    holds: ['settings'],
  },
]

/** The right a route needs, or `undefined` when every role has it. */
export function rightFor(route: Route): keyof Rights | undefined {
  if (route.name === 'book' || route.name === 'waitlist' || route.name === 'clinics') return 'desk'
  if (route.name === 'newPatient' || route.name === 'editPatient') return 'records'
  if (route.name === 'insights') return 'manage'
  return undefined
}

/** How long `G` waits for its second key. */
const SEQUENCE_MS = 1200

/** What the shell's transition is keyed on: the page, not what is open inside it. */
function screenKey(route: Route): string {
  switch (route.name) {
    case 'patient':
    case 'editPatient':
      return `${route.name}:${route.patientId}`
    case 'clinics':
      return `clinics:${route.clinicId ?? ''}`
    default:
      return route.name
  }
}

export interface ShellProps {
  route: Route
  children: ReactNode
}

/**
 * The signed-in app's frame: the rail, the top bar, and the overlays any screen opens (a visit's
 * drawer, the cancel and move dialogs, the shortcut list). It also answers the keyboard.
 */
export function Shell({ route, children }: ShellProps) {
  // The rail's state is held here because a wordmark is wider than the collapsed rail: the brand
  // draws the product name's first letter while the rail is collapsed.
  const [collapsed, setCollapsed] = useState(false)
  const app = useApp()
  const { state, dispatch, me, can, format, world } = app
  const words = WORDS.shell
  const [visit, setVisit] = useState<{ id: string | null; open: boolean }>({
    id: null,
    open: false,
  })
  const [cancelling, setCancelling] = useState<string | null>(null)
  const [moving, setMoving] = useState<string | null>(null)
  const [freed, setFreed] = useState<Appointment | null>(null)
  const [offering, setOffering] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const sequence = useRef<number | null>(null)

  const destinations = DESTINATIONS.filter((entry) => entry.needs === undefined || can[entry.needs])
  const draft = state.bookingDraft
  const clinicId = app.clinicId

  const ui = useMemo<Ui>(
    () => ({
      openVisit: (id) => setVisit({ id, open: true }),
      book: (preset) => {
        // With nothing new to say, a flow that is under way carries on where it was.
        if (preset !== undefined || draft === null) {
          dispatch({
            type: 'bookingDraft',
            draft: { ...EMPTY_BOOKING_DRAFT, clinicId, ...preset },
          })
        }
        navigate(paths.book)
      },
      cancelVisit: (id) => {
        setVisit((held) => ({ ...held, open: false }))
        setCancelling(id)
      },
      moveVisit: (id) => {
        setVisit((held) => ({ ...held, open: false }))
        setMoving(id)
      },
      shortcuts: () => setShortcutsOpen(true),
      tour: () => {
        dispatch({ type: 'toured', accountId: me.id, seen: false })
        navigate(paths.today)
      },
      signOut: () => setSigningOut(true),
    }),
    [dispatch, draft, clinicId, me.id],
  )

  useKeys(state.prefs.shortcuts, (key) => {
    const lower = key.toLowerCase()
    if (sequence.current !== null) {
      window.clearTimeout(sequence.current)
      sequence.current = null
      const destination = destinations.find((entry) => entry.key === lower)
      if (destination !== undefined) navigate(destination.href)
      return destination !== undefined
    }
    if (lower === 'g') {
      sequence.current = window.setTimeout(() => {
        sequence.current = null
      }, SEQUENCE_MS)
      return true
    }
    if (key === '?') {
      setShortcutsOpen(true)
      return true
    }
    if (key === '/') {
      if (!focusSearch()) {
        navigate(paths.patients)
        window.setTimeout(focusSearch, 80)
      }
      return true
    }
    if (lower === 'b' && can.desk) {
      ui.book()
      return true
    }
    return false
  })

  const patient = app.patient(
    route.name === 'patient' || route.name === 'editPatient' ? route.patientId : null,
  )
  const crumbs: BreadcrumbItem[] = (() => {
    switch (route.name) {
      case 'book':
        return [{ label: WORDS.nav.calendar, href: paths.calendar() }, { label: WORDS.nav.book }]
      case 'newPatient':
        return [
          { label: WORDS.nav.patients, href: paths.patients },
          { label: WORDS.nav.newPatient },
        ]
      case 'patient':
        return patient === undefined
          ? []
          : [{ label: WORDS.nav.patients, href: paths.patients }, { label: fullName(patient) }]
      case 'editPatient':
        return patient === undefined
          ? []
          : [
              { label: WORDS.nav.patients, href: paths.patients },
              { label: fullName(patient), href: paths.patient(patient.id) },
              { label: WORDS.nav.editPatient },
            ]
      default:
        return []
    }
  })()

  const draftMonth = can.manage ? monthsWithChanges(state.shifts)[0] : undefined
  const cancelled = state.appointments.find((entry) => entry.id === cancelling)
  const moved = state.appointments.find((entry) => entry.id === moving)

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
        banner={
          draftMonth === undefined || route.name === 'rota' ? undefined : (
            <Banner
              tone="info"
              action={
                <Link href={paths.rota(draftMonth)} variant="standalone">
                  {words.draftBannerAction}
                </Link>
              }
            >
              {words.draftBanner(
                format.month(draftMonth),
                monthStatus(state.shifts, draftMonth, null).changes,
              )}
            </Banner>
          )
        }
        topbar={{
          leading:
            crumbs.length === 0 ? undefined : <Breadcrumbs label={words.location} items={crumbs} />,
          trailing: (
            <Inline gap={2} align="center">
              {can.desk && route.name !== 'book' ? (
                <Tour.Target name="book">
                  <Button size="sm" icon="add" label={words.book} onClick={() => ui.book()} />
                </Tour.Target>
              ) : null}
              <Tour.Target name="help">
                <Menu
                  align="end"
                  trigger={
                    <Button
                      variant="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      icon="help"
                      label={words.help}
                    />
                  }
                  items={[
                    {
                      label: words.helpMenu.shortcuts,
                      icon: 'key',
                      kbd: '?',
                      onSelect: ui.shortcuts,
                    },
                    { label: words.helpMenu.tour, icon: 'refresh', onSelect: ui.tour },
                  ]}
                />
              </Tour.Target>
              <ThemeSwitch size="sm" words={words.look} modeOrder={['system', 'light', 'dark']} />
              <Menu
                align="end"
                trigger={
                  <AvatarButton
                    size="sm"
                    name={me.name.replace('Dr ', '')}
                    label={words.account(me.name)}
                  />
                }
                items={[
                  { kind: 'label', label: `${me.name} · ${WORDS.roles[me.role]}` },
                  {
                    label: words.accountMenu.rota,
                    icon: 'table',
                    onSelect: () => navigate(paths.rota()),
                  },
                  {
                    label: words.accountMenu.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.settings),
                  },
                  { kind: 'separator' },
                  {
                    label: words.accountMenu.lock,
                    icon: 'locked',
                    onSelect: () => dispatch({ type: 'lock', locked: true }),
                  },
                  { label: words.accountMenu.signOut, icon: 'signout', onSelect: ui.signOut },
                ]}
              />
            </Inline>
          ),
        }}
        sidebar={
          <>
            {destinations.map((destination) => (
              <AppShell.NavItem
                key={destination.href}
                icon={destination.icon}
                label={destination.label}
                href={destination.href}
                current={destination.holds.includes(route.name)}
                end={
                  destination.href === paths.waitlist && state.waitlist.length > 0 ? (
                    <Badge tone="accent">{String(state.waitlist.length)}</Badge>
                  ) : undefined
                }
              />
            ))}
          </>
        }
      >
        {children}
      </AppShell>
      <VisitDrawer
        visitId={visit.id}
        open={visit.open}
        onClose={() => setVisit((held) => ({ ...held, open: false }))}
      />
      <CancelDialog
        visit={cancelled}
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        onCancelled={(entry) => {
          const upcoming =
            entry.day > app.now.day || (entry.day === app.now.day && entry.start > app.now.minute)
          if (!upcoming || waitersFor(world, state.waitlist, entry).length === 0) return
          setFreed(entry)
          setOffering(true)
        }}
      />
      <OfferDialog freed={freed ?? undefined} open={offering} onClose={() => setOffering(false)} />
      {moved === undefined ? null : (
        <MoveDialog key={moved.id} visit={moved} onClose={() => setMoving(null)} />
      )}
      <Shortcuts
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        destinations={destinations}
        books={can.desk}
      />
      <ConfirmDialog
        open={signingOut}
        onOpenChange={setSigningOut}
        title={words.signOutTitle}
        description={words.signOutBody}
        confirmLabel={words.signOutConfirm}
        cancelLabel={words.signOutCancel}
        tone="accent"
        onConfirm={() => {
          dispatch({ type: 'signOut' })
          navigate(paths.signIn)
        }}
      />
    </UiContext.Provider>
  )
}
