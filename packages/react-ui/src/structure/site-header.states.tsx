'use client'

import { useEffect, type ReactNode } from 'react'

import { Icon, type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/site-header.module.css'
import { Button } from '../controls/Button'
import { Link } from '../controls/Link'
import { SiteHeader, type SiteHeaderLink } from './SiteHeader'

/** States fixture, from `design/components/site-header.md`'s States table. */

const LINKS: SiteHeaderLink[] = [
  {
    id: 'product',
    label: 'Product',
    items: [
      {
        id: 'analytics',
        label: 'Analytics',
        href: '#analytics',
        description: 'See where every visit comes from.',
      },
      {
        id: 'automation',
        label: 'Automation',
        href: '#automation',
        description: 'Run the same steps on a schedule.',
      },
      { id: 'security', label: 'Security', href: '#security' },
    ],
  },
  { id: 'docs', label: 'Docs', href: '#docs' },
  { id: 'pricing', label: 'Pricing', href: '#pricing' },
  { id: 'blog', label: 'Blog', href: '#blog' },
]

const MANY: SiteHeaderLink[] = [
  ...LINKS,
  { id: 'customers', label: 'Customers', href: '#customers' },
  { id: 'changelog', label: 'Changelog', href: '#changelog' },
  { id: 'community', label: 'Community', href: '#community' },
  { id: 'careers', label: 'Careers', href: '#careers' },
  { id: 'status', label: 'Status', href: '#status' },
  { id: 'contact', label: 'Contact sales', href: '#contact' },
]

/*
 * The drawer's entry links to queries, not fragments. While the drawer slides in, its links are
 * off screen, and axe reads an off-screen link to a fragment as a skip link whose target is
 * missing.
 */
const query = (href: string) => `?page=${href.slice(1)}`
const QUERIES: SiteHeaderLink[] = LINKS.map((link) =>
  link.items === undefined
    ? { id: link.id, label: link.label, href: query(link.href ?? '#') }
    : {
        id: link.id,
        label: link.label,
        items: link.items.map((item) => ({ ...item, href: query(item.href) })),
      },
)

const MARK = <Icon name="droplet" size="lg" />

const ACTIONS = (
  <>
    <Link variant="standalone" href="#sign-in">
      Sign in
    </Link>
    <Button label="Get started" />
  </>
)

/** A phone's column: a box narrower than the header's breakpoint, so the links go behind the menu. */
function Phone({ children }: { children: ReactNode }) {
  return <div className={styles.harnessPhone}>{children}</div>
}

/*
 * The controls the two pressing entries press. Each entry's brand links to an address of its
 * own, so a gallery that draws every entry on one page presses that entry's control.
 */
const OPEN_GROUP =
  '[data-member="site-header"]:has(a[href="#lumen"]) [data-site-header-part="trigger"]'
const OPEN_DRAWER =
  '[data-member="site-header"]:has(a[href="#menu"]) button[aria-expanded]:not([data-site-header-part])'

/** How many frames a press waits for its control before it gives up. */
const PRESS_FRAMES = 60

/**
 * Presses a control once it is drawn, as a reader presses it, because no prop opens a group's
 * panel or the drawer: they are a reader's moment, not the page's state.
 */
function Press({ selector }: { selector: string }) {
  useEffect(() => {
    let frame = 0
    let waited = 0
    const press = () => {
      const control = document.querySelector<HTMLElement>(selector)
      if (control === null || control.getClientRects().length === 0) {
        if (++waited < PRESS_FRAMES) frame = requestAnimationFrame(press)
        return
      }
      control.click()
    }
    frame = requestAnimationFrame(press)
    return () => cancelAnimationFrame(frame)
  }, [selector])
  return null
}

export const states: ComponentStates = {
  component: 'SiteHeader',

  entries: [
    {
      name: 'default — the brand, the links with one current, and the actions',
      render: () => (
        <SiteHeader name="Lumen" mark={MARK} links={LINKS} current="docs" actions={ACTIONS} />
      ),
    },
    {
      name: 'a group open — its panel of links under its button',
      render: () => (
        <>
          <Press selector={OPEN_GROUP} />
          <SiteHeader
            name="Lumen"
            home="#lumen"
            mark={MARK}
            links={LINKS}
            current="docs"
            actions={ACTIONS}
          />
        </>
      ),
    },
    {
      name: 'a page in a group is current — the group is marked too',
      render: () => (
        <SiteHeader name="Lumen" mark={MARK} links={LINKS} current="analytics" actions={ACTIONS} />
      ),
    },
    {
      name: 'no current page — the reader is outside every link',
      render: () => <SiteHeader name="Lumen" mark={MARK} links={LINKS} actions={ACTIONS} />,
    },
    {
      name: 'many links — the row wraps onto a further line where the bar runs out of room',
      render: () => <SiteHeader name="Lumen" links={MANY} current="pricing" />,
    },
    {
      name: 'no links — the brand and the actions, and no menu button',
      render: () => <SiteHeader name="Lumen" mark={MARK} links={[]} actions={ACTIONS} />,
    },
    {
      name: 'the name alone — no mark, no links, no actions',
      render: () => <SiteHeader name="Lumen" links={[]} />,
    },
    {
      name: 'sticky — held at the top of the window while the page scrolls',
      render: () => <SiteHeader name="Lumen" mark={MARK} links={LINKS} sticky />,
      expect: { 'data-sticky': '' },
    },
    {
      name: 'a phone’s width — the links behind the menu button, the mark alone',
      render: () => (
        <Phone>
          <SiteHeader name="Lumen" mark={MARK} links={LINKS} current="docs" actions={ACTIONS} />
        </Phone>
      ),
    },
    {
      name: 'a phone’s width, no mark — the name ends in an ellipsis before the actions',
      render: () => (
        <Phone>
          <SiteHeader
            name="Lumen Analytics for Teams"
            links={LINKS}
            current="docs"
            actions={ACTIONS}
          />
        </Phone>
      ),
    },
    {
      name: 'the drawer open — every link, each group under its name',
      render: () => (
        <>
          <Press selector={OPEN_DRAWER} />
          <Phone>
            <SiteHeader name="Lumen" home="#menu" mark={MARK} links={QUERIES} current="analytics" />
          </Phone>
        </>
      ),
    },
  ],

  /*
   * Hover and keyboard focus no prop reaches. An open group is a reader's press, which the
   * open entry makes, and the stylesheet keys its button's fill and its chevron on it.
   */
  requiredSelectors: [':hover', ':focus-visible', '[aria-expanded="true"]', '[aria-current]'],
}
