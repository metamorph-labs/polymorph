import type { ReactNode } from 'react'

import { AppShell, AvatarButton, Banner, Inline, Link, Menu, toast } from '@polymorph/react-ui'

import { ANNOUNCEMENT } from '../content/site'
import { Brand } from '../parts/Brand'
import { navigate, paths, type Route } from '../router'
import { sessionOf, useStore } from '../state/store'
import { ThemeSwitch } from '../ThemeSwitch'
import { SITE } from '../words/site'
import { Footer } from './Footer'

export interface SiteShellProps {
  route: Route
  /** The address, which the page's arrival is keyed on. */
  transitionKey: string
  /**
   * `page` is a page composed from layout members, which takes the frame's reading surface.
   * `full` is a page archetype, which brings its own measure.
   */
  layout: 'page' | 'full'
  children: ReactNode
}

/**
 * The public site's frame: the shell with its navigation along the top. The destinations are
 * NavItems in two groups, so at a phone width they are the shell's own drawer. The announcement is
 * the frame's banner, and the footer closes every page.
 */
export function SiteShell({ route, transitionKey, layout, children }: SiteShellProps) {
  const { state, dispatch } = useStore()
  const account = sessionOf(state)
  const words = SITE.navigation
  const announced = !state.site.dismissed.includes(ANNOUNCEMENT.id)

  const signOut = () => {
    dispatch({ type: 'session/end' })
    toast({ title: SITE.toasts.signedOut, durationMs: 3000 })
  }

  // A system chosen while an account is signed in is that account's, as it is on its Account page.
  const look = (
    <ThemeSwitch
      words={SITE.look}
      modeOrder={['system', 'light', 'dark']}
      onTheme={
        account === null
          ? undefined
          : (system) =>
              dispatch({
                type: 'account/patch',
                patch: { preferences: { ...account.preferences, system } },
              })
      }
    />
  )

  return (
    <AppShell
      navigation="top"
      contentLayout={layout}
      transitionKey={transitionKey}
      brand={<Brand href={paths.home} />}
      messages={{
        primaryNavigation: words.label,
        expandSidebar: words.expand,
        collapseSidebar: words.collapse,
        closeNavigation: words.close,
        openNavigation: words.open,
        skipToContent: SITE.skip,
      }}
      banner={
        announced ? (
          <Banner
            tone="info"
            dismissLabel={SITE.announcement.dismiss}
            onDismiss={() => dispatch({ type: 'site/dismiss', id: ANNOUNCEMENT.id })}
            action={<Link href={paths.changelog()}>{ANNOUNCEMENT.action}</Link>}
          >
            {ANNOUNCEMENT.text}
          </Banner>
        ) : undefined
      }
      sidebar={
        <>
          <AppShell.NavGroup label={words.product}>
            <AppShell.NavItem
              label={words.features}
              href={paths.features}
              current={route.name === 'features'}
            />
            <AppShell.NavItem
              label={words.pricing}
              href={paths.pricing}
              current={route.name === 'pricing'}
            />
            <AppShell.NavItem
              label={words.customers}
              href={paths.customers}
              current={route.name === 'customers' || route.name === 'story'}
            />
          </AppShell.NavGroup>
          <AppShell.NavGroup label={words.resources}>
            <AppShell.NavItem
              label={words.changelog}
              href={paths.changelog()}
              current={route.name === 'changelog'}
            />
            <AppShell.NavItem
              label={words.help}
              href={paths.help()}
              current={
                route.name === 'help' || route.name === 'article' || route.name === 'contact'
              }
            />
          </AppShell.NavGroup>
        </>
      }
      topbar={{
        trailing:
          account === null ? (
            <Inline gap={3} align="center">
              {look}
              <Link variant="button" buttonVariant="ghost" tone="neutral" href={paths.signIn}>
                {SITE.account.signIn}
              </Link>
              <Link variant="button" buttonVariant="solid" href={paths.signUp()}>
                {SITE.account.start}
              </Link>
            </Inline>
          ) : (
            <Inline gap={3} align="center">
              {look}
              <Link variant="button" buttonVariant="soft" href={paths.dashboard}>
                {SITE.account.open}
              </Link>
              <Menu
                align="end"
                trigger={
                  <AvatarButton name={account.name} label={SITE.account.menu(account.name)} />
                }
                items={[
                  {
                    label: SITE.account.dashboard,
                    icon: 'home',
                    onSelect: () => navigate(paths.dashboard),
                  },
                  {
                    label: SITE.account.settings,
                    icon: 'settings',
                    onSelect: () => navigate(paths.account()),
                  },
                  { kind: 'separator' },
                  { label: SITE.account.signOut, icon: 'signout', onSelect: signOut },
                ]}
              />
            </Inline>
          ),
      }}
    >
      {children}
      <Footer inset={layout === 'full'} />
    </AppShell>
  )
}
