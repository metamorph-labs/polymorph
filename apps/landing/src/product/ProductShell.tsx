import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

import {
  AppShell,
  AvatarButton,
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  Link,
  Menu,
  Tooltip,
  Tour,
  toast,
} from '@polymorph/react-ui'

import { planOf } from '../data/plans'
import type { Invoice } from '../data/types'
import { dayOf } from '../format'
import { allowance, stateOf } from '../logic/invoices'
import { Brand } from '../parts/Brand'
import { useKeys } from '../parts/keys'
import { navigate, paths, type Route } from '../router'
import { useAccount, useSitting, useStore } from '../state/store'
import { ThemeSwitch } from '../ThemeSwitch'
import { APP, DASHBOARD, INVOICE, SETUP } from '../words/app'
import { SITE } from '../words/site'
import { InvoiceEditor } from './InvoiceEditor'

export interface Product {
  /** Opens the invoice form: for a new invoice, or to change one. */
  edit: (invoice: Invoice | null) => void
  /** Goes to the dashboard and starts its tour. */
  tour: () => void
}

const ProductContext = createContext<Product | null>(null)

export function useProduct(): Product {
  const value = useContext(ProductContext)
  if (value === null) throw new Error('useProduct: no ProductShell above')
  return value
}

/** How long after G its second key still counts. */
const CHORD_MS = 1500

const CHORDS: Record<string, string> = {
  d: paths.dashboard,
  i: paths.invoices(),
  c: paths.clients,
}

export interface ProductShellProps {
  route: Route
  transitionKey: string
  children: ReactNode
}

/**
 * The signed-in product's frame: the rail, the acts that are always in reach along the top, and
 * the invoice form, which any page can open. While setup is unfinished the frame says so on every
 * page but the setup itself.
 */
export function ProductShell({ route, transitionKey, children }: ProductShellProps) {
  const { dispatch, now } = useStore()
  const account = useAccount()
  const [editing, setEditing] = useState<{ invoice: Invoice | null; key: number } | null>(null)
  const [limited, setLimited] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [, setTourOpen] = useSitting<boolean>('tour:open', false)
  const chord = useRef(0)
  const today = dayOf(now())
  const words = APP.navigation
  const overdue = account.invoices.filter((invoice) => stateOf(invoice, today) === 'overdue').length

  const product = useMemo<Product>(
    () => ({
      edit: (invoice) => {
        const left = allowance(account, now())
        if (invoice === null && left !== null && left.used >= left.limit) {
          setLimited(true)
          return
        }
        setEditing((held) => ({ invoice, key: (held?.key ?? 0) + 1 }))
      },
      tour: () => {
        navigate(paths.dashboard)
        setTourOpen(true)
      },
    }),
    [account, now, setTourOpen],
  )

  useKeys((pressed, event) => {
    if (chord.current !== 0 && event.timeStamp - chord.current < CHORD_MS) {
      chord.current = 0
      const href = CHORDS[pressed]
      if (href === undefined) return false
      navigate(href)
      return true
    }
    switch (pressed) {
      case 'g':
        chord.current = event.timeStamp
        return true
      case 'n':
        product.edit(null)
        return true
      case '?':
        navigate(paths.help())
        return true
    }
    return false
  })

  const signOut = () => {
    dispatch({ type: 'session/end' })
    navigate(paths.signIn, { replace: true })
    toast({ title: APP.toasts.signedOut, durationMs: 3000 })
  }

  const resume =
    !account.setup.finished && route.name !== 'setup' ? (
      <Banner tone="neutral" action={<Link href={paths.setup}>{APP.resume.action}</Link>}>
        {APP.resume.text(account.setup.step, SETUP.steps.length)}
      </Banner>
    ) : undefined

  return (
    <ProductContext.Provider value={product}>
      <AppShell
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        resizable
        brand={<Brand href={paths.dashboard} markOnly={collapsed} />}
        transitionKey={transitionKey}
        banner={resume}
        messages={{
          primaryNavigation: words.label,
          expandSidebar: words.expand,
          collapseSidebar: words.collapse,
          closeNavigation: words.close,
          openNavigation: words.open,
        }}
        topbar={{
          trailing: (
            <>
              <ThemeSwitch
                words={SITE.look}
                onTheme={(system) =>
                  dispatch({
                    type: 'account/patch',
                    patch: { preferences: { ...account.preferences, system } },
                  })
                }
              />
              <Tour.Target name="new">
                <Tooltip content={APP.topbar.newKey}>
                  <Button
                    icon="add"
                    label={APP.topbar.newInvoice}
                    onClick={() => product.edit(null)}
                  />
                </Tooltip>
              </Tour.Target>
              <Menu
                align="end"
                trigger={<AvatarButton name={account.name} label={APP.topbar.menu(account.name)} />}
                items={[
                  {
                    label: APP.topbar.account,
                    icon: 'settings',
                    onSelect: () => navigate(paths.account()),
                  },
                  { label: APP.topbar.tour, icon: 'help', onSelect: product.tour },
                  {
                    label: APP.topbar.site,
                    icon: 'open-external',
                    onSelect: () => navigate(paths.home),
                  },
                  { kind: 'separator' },
                  { label: APP.topbar.signOut, icon: 'signout', onSelect: signOut },
                ]}
              />
            </>
          ),
        }}
        sidebarFooter={
          <AppShell.UserCard
            name={account.name}
            detail={
              account.business.name === ''
                ? planOf(account.plan).name
                : `${account.business.name} · ${planOf(account.plan).name}`
            }
          />
        }
        sidebar={
          <>
            <AppShell.NavGroup label={words.work}>
              <AppShell.NavItem
                icon="home"
                label={words.dashboard}
                href={paths.dashboard}
                current={route.name === 'dashboard' || route.name === 'setup'}
              />
              <AppShell.NavItem
                icon="document"
                label={words.invoices}
                href={paths.invoices()}
                current={route.name === 'invoices' || route.name === 'invoice'}
                end={
                  overdue === 0 ? undefined : <Badge tone="danger">{words.overdue(overdue)}</Badge>
                }
              />
              <AppShell.NavItem
                icon="team"
                label={words.clients}
                href={paths.clients}
                current={route.name === 'clients'}
              />
            </AppShell.NavGroup>
            <AppShell.NavGroup label={words.you}>
              <AppShell.NavItem
                icon="settings"
                label={words.account}
                href={paths.account()}
                current={route.name === 'account'}
              />
              <AppShell.NavItem icon="help" label={words.help} href={paths.help()} />
            </AppShell.NavGroup>
          </>
        }
      >
        {children}
      </AppShell>
      {editing === null ? null : (
        <InvoiceEditor
          key={editing.key}
          account={account}
          invoice={editing.invoice}
          onClose={() => setEditing(null)}
          onSaved={(saved, created) => {
            setEditing(null)
            toast.success(created ? INVOICE.toasts.created(saved.number) : INVOICE.toasts.saved, {
              durationMs: 4000,
            })
            if (created) navigate(paths.invoice(saved.id))
          }}
        />
      )}
      <ConfirmDialog
        open={limited}
        onOpenChange={setLimited}
        tone="accent"
        title={DASHBOARD.allowance.used}
        description={`${DASHBOARD.allowance.note} ${INVOICE.toasts.limit}.`}
        confirmLabel={DASHBOARD.allowance.upgrade}
        onConfirm={() => navigate(paths.account('plan'))}
      />
    </ProductContext.Provider>
  )
}
